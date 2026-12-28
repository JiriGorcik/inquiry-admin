import { Test } from '@nestjs/testing';
import { InquiriesService } from './inquiries.service.js';
import { InquiryCacheService } from './inquiry-cache.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { makeInquiry } from '../../test/factories/inquiry.factory.js';
import { NotFoundException } from '@nestjs/common';

describe('InquiriesService', () => {
  let service: InquiriesService;
  const prisma = {
    inquiry: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    // The array form of $transaction runs the queries it gets and returns their results in order.
    prisma.$transaction.mockImplementation((queries: Promise<unknown>[]) =>
      Promise.all(queries),
    );

    const module = await Test.createTestingModule({
      providers: [
        InquiriesService,
        { provide: PrismaService, useValue: prisma },
        // An empty cache: every read goes to the database.
        {
          provide: InquiryCacheService,
          useValue: { get: () => null, save: vi.fn(), delete: vi.fn() },
        },
      ],
    }).compile();

    service = module.get(InquiriesService);
  });

  it('returns the first page sorted by time of creation, with note counts and the total', async () => {
    const newer = makeInquiry({ id: 2 });
    const older = makeInquiry({ id: 1 });
    prisma.inquiry.findMany.mockResolvedValue([
      { ...newer, _count: { notes: 3 } },
      { ...older, _count: { notes: 0 } },
    ]);
    prisma.inquiry.count.mockResolvedValue(2);

    await expect(
      service.findAll({
        page: 1,
        pageSize: 20,
        sort: 'createdAt',
        order: 'desc',
      }),
    ).resolves.toEqual({
      inquiries: [
        { ...newer, noteCount: 3 },
        { ...older, noteCount: 0 },
      ],
      total: 2,
      page: 1,
      pageSize: 20,
    });

    expect(prisma.inquiry.findMany).toHaveBeenCalledWith({
      where: { status: undefined },
      include: { _count: { select: { notes: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: 0,
      take: 20,
    });
    expect(prisma.inquiry.count).toHaveBeenCalledWith({
      where: { status: undefined },
    });
  });

  it('filters by status and by name or e-mail, and skips earlier pages', async () => {
    prisma.inquiry.findMany.mockResolvedValue([]);
    prisma.inquiry.count.mockResolvedValue(0);

    await service.findAll({
      q: 'jana',
      status: 'done',
      page: 3,
      pageSize: 10,
      sort: 'name',
      order: 'asc',
    });

    const where = {
      status: 'done',
      OR: [
        { name: { contains: 'jana', mode: 'insensitive' } },
        { email: { contains: 'jana', mode: 'insensitive' } },
      ],
    };
    expect(prisma.inquiry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where,
        orderBy: [{ name: 'asc' }, { id: 'desc' }],
        skip: 20,
        take: 10,
      }),
    );
    expect(prisma.inquiry.count).toHaveBeenCalledWith({ where });
  });

  it('returns inquiry detail', async () => {
    const row = makeInquiry({ id: 5 });
    prisma.inquiry.findUnique.mockResolvedValue(row);

    await expect(service.findOne(5)).resolves.toEqual(row);

    expect(prisma.inquiry.findUnique).toHaveBeenCalledWith({
      where: { id: 5 },
      include: {
        notes: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] },
        statusChanges: { orderBy: [{ changedAt: 'desc' }, { id: 'desc' }] },
      },
    });
  });

  it('throws 404 when the inquiry does not exist', async () => {
    prisma.inquiry.findUnique.mockResolvedValue(null);

    await expect(service.findOne(7)).rejects.toBeInstanceOf(NotFoundException);
  });
});
