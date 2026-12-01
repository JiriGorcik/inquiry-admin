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
});
