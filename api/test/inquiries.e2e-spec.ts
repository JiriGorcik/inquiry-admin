import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { makeInquiry } from './factories/inquiry.factory.js';

describe('InquiriesController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.inquiry.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET all inquiry sorted by createdAt', async () => {
    const olderInquiry = await prisma.inquiry.create({
      data: makeInquiry({ id: undefined, createdAt: new Date('2026-11-01') }),
    });
    const newerInquiry = await prisma.inquiry.create({
      data: makeInquiry({ id: undefined, createdAt: new Date('2026-11-02') }),
    });

    const response = await request(app.getHttpServer())
      .get(`/api/inquiries`)
      .expect(200);

    expect(
      response.body.inquiries.map((inquiry: { id: number }) => inquiry.id),
    ).toEqual([newerInquiry.id, olderInquiry.id]);
  });

  it('GET returns the requested page and the total', async () => {
    const created = [];
    for (const day of [1, 2, 3]) {
      created.push(
        await prisma.inquiry.create({
          data: makeInquiry({
            id: undefined,
            createdAt: new Date(`2026-11-0${day}`),
          }),
        }),
      );
    }

    const response = await request(app.getHttpServer())
      .get('/api/inquiries?page=2&pageSize=2')
      .expect(200);

    expect(response.body).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect(
      response.body.inquiries.map((inquiry: { id: number }) => inquiry.id),
    ).toEqual([created[0].id]);
  });

  it('GET uses page 1 and 20 rows when the query has none', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/inquiries')
      .expect(200);

    expect(response.body).toEqual({
      inquiries: [],
      total: 0,
      page: 1,
      pageSize: 20,
    });
  });

  it('GET filters by status and finds name or e-mail regardless of case', async () => {
    await prisma.inquiry.createMany({
      data: [
        makeInquiry({
          id: undefined,
          name: 'Jana Nová',
          email: 'a@example.cz',
        }),
        makeInquiry({ id: undefined, name: 'Petr', email: 'JANA@example.cz' }),
        makeInquiry({
          id: undefined,
          name: 'Jana Hotová',
          email: 'b@example.cz',
          status: 'done',
        }),
        makeInquiry({ id: undefined, name: 'Karel', email: 'k@example.cz' }),
      ],
    });

    const search = await request(app.getHttpServer())
      .get('/api/inquiries?q=%20jana%20&status=new')
      .expect(200);

    expect(search.body.total).toBe(2);
    expect(
      search.body.inquiries.map((inquiry: { name: string }) => inquiry.name),
    ).toEqual(expect.arrayContaining(['Jana Nová', 'Petr']));

    const done = await request(app.getHttpServer())
      .get('/api/inquiries?status=done')
      .expect(200);

    expect(done.body.total).toBe(1);
    expect(done.body.inquiries[0].name).toBe('Jana Hotová');
  });

  it.each([
    ['page=0'],
    ['page=abc'],
    ['pageSize=101'],
    ['status=pending'],
    ['status='],
  ])('GET rejects an invalid query (%s) with 400', async (query) => {
    await request(app.getHttpServer())
      .get(`/api/inquiries?${query}`)
      .expect(400);
  });

  it('GET(:id) get inquiry detail', async () => {
    const inquiry = await prisma.inquiry.create({
      data: makeInquiry({ id: undefined }),
    });

    const response = await request(app.getHttpServer())
      .get(`/api/inquiries/${inquiry.id}`)
      .expect(200);

    expect(response.body.inquiry.id).toBe(inquiry.id);
  });

  it('GET(:id) get inquiry detail 404 error', async () => {
    return request(app.getHttpServer())
      .get(`/api/inquiries/9999999`)
      .expect(404);
  });

  it('GET(:id) get inquiry detail 400 error', async () => {
    return request(app.getHttpServer()).get(`/api/inquiries/abc`).expect(400);
  });

  it('PATCH(:id) update inquiry status', async () => {
    const inquiry = await prisma.inquiry.create({
      data: makeInquiry({ id: undefined }),
    });

    await request(app.getHttpServer())
      .patch(`/api/inquiries/${inquiry.id}`)
      .send({ status: 'done' })
      .expect(200);

    const saved = await prisma.inquiry.findUnique({
      where: { id: inquiry.id },
    });
    expect(saved?.status).toBe('done');
  });

  it('PATCH(:id) update inquiry status 404 error', async () => {
    await request(app.getHttpServer())
      .patch(`/api/inquiries/999999`)
      .send({ status: 'done' })
      .expect(404);
  });

  it('PATCH(:id) update inquiry status 400 error (wrong id)', async () => {
    await request(app.getHttpServer())
      .patch(`/api/inquiries/abc`)
      .send({ status: 'done' })
      .expect(400);
  });

  it('PATCH(:id) update inquiry status 400 error (wrong status)', async () => {
    const inquiry = await prisma.inquiry.create({
      data: makeInquiry({ id: undefined }),
    });

    await request(app.getHttpServer())
      .patch(`/api/inquiries/${inquiry.id}`)
      .send({ status: 'pending' })
      .expect(400);

    const saved = await prisma.inquiry.findUnique({
      where: { id: inquiry.id },
    });
    expect(saved?.status).toBe('new');
  });

  it('PATCH(:id) update inquiry status 400 error (empty status)', async () => {
    const inquiry = await prisma.inquiry.create({
      data: makeInquiry({ id: undefined }),
    });

    await request(app.getHttpServer())
      .patch(`/api/inquiries/${inquiry.id}`)
      .send({})
      .expect(400);

    const saved = await prisma.inquiry.findUnique({
      where: { id: inquiry.id },
    });
    expect(saved?.status).toBe('new');
  });

  it('POST create new inquiry', async () => {
    const requestBody = makeInquiry({
      id: undefined,
      createdAt: undefined,
      status: undefined,
    });

    const createdInquiry = await request(app.getHttpServer())
      .post(`/api/inquiries`)
      .send(requestBody)
      .expect(201);

    const saved = await prisma.inquiry.findUnique({
      where: { id: createdInquiry.body.inquiry.id },
    });

    expect(saved).toMatchObject({
      name: 'Jana',
      email: 'jana@example.com',
      service: 'kuchyne',
      message: 'Nová kuchyň',
      status: 'new',
    });
  });

  it('POST create new inquiry, 400 error validation', async () => {
    const requestBody = makeInquiry({
      id: undefined,
      createdAt: undefined,
      status: undefined,
      name: undefined,
    });

    await request(app.getHttpServer())
      .post(`/api/inquiries`)
      .send(requestBody)
      .expect(400);

    const inquiriesCount = await prisma.inquiry.count();

    expect(inquiriesCount).toBe(0);
  });

  it('POST(:id/notes) creates a note with the trimmed text', async () => {
    const inquiry = await prisma.inquiry.create({
      data: makeInquiry({ id: undefined }),
    });

    const response = await request(app.getHttpServer())
      .post(`/api/inquiries/${inquiry.id}/notes`)
      .send({ text: '  Volal jsem, ozve se zítra  ' })
      .expect(201);

    expect(response.body.note).toMatchObject({
      inquiryId: inquiry.id,
      text: 'Volal jsem, ozve se zítra',
    });

    const saved = await prisma.note.findMany({
      where: { inquiryId: inquiry.id },
    });
    expect(saved.map((note) => note.text)).toEqual([
      'Volal jsem, ozve se zítra',
    ]);
  });

  it.each([
    ['blank text', { text: '   ' }],
    ['text over 2000 characters', { text: 'a'.repeat(2001) }],
    ['missing text', {}],
  ])('POST(:id/notes) rejects %s with 400', async (_case, body) => {
    const inquiry = await prisma.inquiry.create({
      data: makeInquiry({ id: undefined }),
    });

    await request(app.getHttpServer())
      .post(`/api/inquiries/${inquiry.id}/notes`)
      .send(body)
      .expect(400);

    expect(await prisma.note.count()).toBe(0);
  });

  it('POST(:id/notes) returns 404 for an unknown inquiry', async () => {
    await request(app.getHttpServer())
      .post('/api/inquiries/999999/notes')
      .send({ text: 'Poznámka' })
      .expect(404);

    expect(await prisma.note.count()).toBe(0);
  });
});
