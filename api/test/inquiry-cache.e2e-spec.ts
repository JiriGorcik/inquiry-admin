import { Test } from '@nestjs/testing';
import { INestApplication, Logger } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RedisService } from '../src/redis/redis.service.js';
import { makeInquiry } from './factories/inquiry.factory.js';

describe('Cache of the inquiry detail (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  let id: number;

  const getDetail = async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/inquiries/${id}`)
      .expect(200);
    return response.body.inquiry;
  };

  const changeStatus = () =>
    request(app.getHttpServer())
      .patch(`/api/inquiries/${id}`)
      .send({ status: 'done' })
      .expect(200);

  const addNote = () =>
    request(app.getHttpServer())
      .post(`/api/inquiries/${id}/notes`)
      .send({ text: 'Zavolat' })
      .expect(201);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    redis = app.get(RedisService);
  });

  beforeEach(async () => {
    await redis.client.flushDb();
    await prisma.inquiry.deleteMany();
    const inquiry = await prisma.inquiry.create({
      data: makeInquiry({ id: undefined, name: 'Jana' }),
    });
    id = inquiry.id;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  it('logs a miss on the first read and a hit on the second', async () => {
    const log = vi.spyOn(Logger.prototype, 'log');

    await getDetail();
    await getDetail();

    expect(log.mock.calls.map(([message]) => message)).toEqual([
      `miss inquiry:${id}`,
      `hit inquiry:${id}`,
    ]);
  });

  it('serves the second read from the cache, with the same data as the first', async () => {
    const first = await getDetail();
    // Changed directly in the database, so only the cache can still have the old name.
    await prisma.inquiry.update({ where: { id }, data: { name: 'Petra' } });

    expect(await getDetail()).toEqual(first);
  });

  it('keeps the copy for five minutes at most', async () => {
    await getDetail();

    const ttl = await redis.client.ttl(`inquiry:${id}`);
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(300);
  });

  it('returns 404 for an unknown inquiry, the second time too', async () => {
    await prisma.inquiry.deleteMany();

    await request(app.getHttpServer()).get(`/api/inquiries/${id}`).expect(404);
    await request(app.getHttpServer()).get(`/api/inquiries/${id}`).expect(404);
  });

  it('shows the new status and its history right after the change', async () => {
    await getDetail();
    await changeStatus();

    const detail = await getDetail();
    expect(detail.status).toBe('done');
    expect(detail.statusChanges).toMatchObject([{ status: 'done' }]);
  });

  it('shows a new note right after it is added', async () => {
    await getDetail();
    await addNote();

    expect((await getDetail()).notes).toMatchObject([{ text: 'Zavolat' }]);
  });

  it('deletes only the changed inquiry from the cache', async () => {
    await redis.client.set('inquiry:other', 'still here');
    await getDetail();
    await changeStatus();
    await addNote();

    expect(await redis.client.keys('*')).toEqual(['inquiry:other']);
  });

  it('works without Redis and logs a warning instead of failing', async () => {
    const down = () => Promise.reject(new Error('Redis is down'));
    vi.spyOn(redis.client, 'get').mockImplementation(down);
    vi.spyOn(redis.client, 'set').mockImplementation(down);
    vi.spyOn(redis.client, 'del').mockImplementation(down);
    const warn = vi.spyOn(Logger.prototype, 'warn');

    await getDetail();
    await changeStatus();
    await addNote();

    const detail = await getDetail();
    expect(detail.status).toBe('done');
    expect(detail.notes).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Redis is down'));
  });
});
