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

  it('GET returns the number of notes for every inquiry', async () => {
    const withNotes = await prisma.inquiry.create({
      data: {
        ...makeInquiry({ id: undefined }),
        notes: { create: [{ text: 'Zavolat' }, { text: 'Poslat nabídku' }] },
      },
    });
    const withoutNotes = await prisma.inquiry.create({
      data: makeInquiry({ id: undefined }),
    });

    const response = await request(app.getHttpServer())
      .get('/api/inquiries')
      .expect(200);

    const counts = response.body.inquiries.map(
      (inquiry: { id: number; noteCount: number }) => [
        inquiry.id,
        inquiry.noteCount,
      ],
    );
    expect(counts).toHaveLength(2);
    expect(counts).toEqual(
      expect.arrayContaining([
        [withNotes.id, 2],
        [withoutNotes.id, 0],
      ]),
    );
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

  it('GET sorts by name in Czech order, equal names from the newest', async () => {
    for (const name of ['Zeman', 'Čapek', 'Dvořák', 'Cibulka', 'Zeman']) {
      await prisma.inquiry.create({
        data: makeInquiry({ id: undefined, name }),
      });
    }

    const response = await request(app.getHttpServer())
      .get('/api/inquiries?sort=name&order=asc')
      .expect(200);

    const rows = response.body.inquiries as { id: number; name: string }[];
    expect(rows.map((row) => row.name)).toEqual([
      'Cibulka',
      'Čapek',
      'Dvořák',
      'Zeman',
      'Zeman',
    ]);
    expect(rows[3].id).toBeGreaterThan(rows[4].id);
  });

  it.each([
    ['page=0'],
    ['page=abc'],
    ['pageSize=101'],
    ['status=pending'],
    ['status='],
    ['sort=password'],
    ['order=up'],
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

  describe('PATCH(:id) status change', () => {
    async function createNewInquiry() {
      return prisma.inquiry.create({
        data: {
          ...makeInquiry({ id: undefined }),
          statusChanges: { create: { status: 'new' } },
        },
      });
    }

    async function getHistory(inquiryId: number) {
      const changes = await prisma.statusChange.findMany({
        where: { inquiryId },
        orderBy: { id: 'asc' },
      });
      return changes.map((change) => change.status);
    }

    async function countWaitingQueries() {
      const rows = await prisma.$queryRaw<{ waiting: number }[]>`
        SELECT count(*)::int AS waiting FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      return rows[0].waiting;
    }

    function sendStatus(id: number, status: string) {
      return request(app.getHttpServer())
        .patch(`/api/inquiries/${id}`)
        .send({ status });
    }

    it('changes the status and adds one history row', async () => {
      const inquiry = await createNewInquiry();

      const response = await sendStatus(inquiry.id, 'done').expect(200);

      const saved = await prisma.inquiry.findUnique({
        where: { id: inquiry.id },
      });
      expect(saved?.status).toBe('done');
      // The response is the whole saved inquiry, as JSON.
      expect(response.body.inquiry).toEqual(JSON.parse(JSON.stringify(saved)));
      expect(await getHistory(inquiry.id)).toEqual(['new', 'done']);
    });

    it('returns 200 and writes nothing when the status is already set', async () => {
      const inquiry = await createNewInquiry();
      await sendStatus(inquiry.id, 'done').expect(200);
      const before = await prisma.inquiry.findUnique({
        where: { id: inquiry.id },
      });

      const response = await sendStatus(inquiry.id, 'done').expect(200);

      expect(response.body.inquiry).toMatchObject({
        id: inquiry.id,
        status: 'done',
      });
      const after = await prisma.inquiry.findUnique({
        where: { id: inquiry.id },
      });
      expect(after?.updatedAt).toEqual(before?.updatedAt);
      expect(await getHistory(inquiry.id)).toEqual(['new', 'done']);
    });

    it('adds one history row when the same change arrives twice at once', async () => {
      const inquiry = await createNewInquiry();
      let responses: Promise<request.Response[]> | undefined;

      // The test locks the row, so both requests have to wait before they can write.
      // When the lock is released, they continue at the same moment.
      await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Inquiry" WHERE id = ${inquiry.id} FOR UPDATE`;
        responses = Promise.all([
          sendStatus(inquiry.id, 'done'),
          sendStatus(inquiry.id, 'done'),
        ]);
        await vi.waitFor(
          async () => expect(await countWaitingQueries()).toBe(2),
          { timeout: 3000 },
        );
      });

      const statuses = (await responses)?.map((response) => response.status);
      expect(statuses).toEqual([200, 200]);
      expect(await getHistory(inquiry.id)).toEqual(['new', 'done']);
    });

    it('returns 404 for an unknown inquiry and writes no history', async () => {
      await sendStatus(999999, 'done').expect(404);

      expect(await prisma.statusChange.count()).toBe(0);
    });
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
