import { Test } from '@nestjs/testing';
import { InquiriesService } from './inquiries.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { makeInquiry } from '../../test/factories/inquiry.factory.js';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';

describe('InquiriesService', () => {
  let service: InquiriesService;
  const prisma = {
    inquiry: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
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
      ],
    }).compile();

    service = module.get(InquiriesService);
  });

  it('returns the first page sorted by time of creation, with the total', async () => {
    const rows = [makeInquiry({ id: 2 }), makeInquiry({ id: 1 })];
    prisma.inquiry.findMany.mockResolvedValue(rows);
    prisma.inquiry.count.mockResolvedValue(2);

    await expect(service.findAll({ page: 1, pageSize: 20 })).resolves.toEqual({
      inquiries: rows,
      total: 2,
      page: 1,
      pageSize: 20,
    });

    expect(prisma.inquiry.findMany).toHaveBeenCalledWith({
      where: { status: undefined },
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

    await service.findAll({ q: 'jana', status: 'done', page: 3, pageSize: 10 });

    const where = {
      status: 'done',
      OR: [
        { name: { contains: 'jana', mode: 'insensitive' } },
        { email: { contains: 'jana', mode: 'insensitive' } },
      ],
    };
    expect(prisma.inquiry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where, skip: 20, take: 10 }),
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

  it('update inquiry success', async () => {
    const row = makeInquiry({ id: 5, status: 'done' });
    prisma.inquiry.update.mockResolvedValue(row);

    await expect(service.updateStatus(5, 'done')).resolves.toEqual(row);

    expect(prisma.inquiry.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { status: 'done' },
    });
  });

  it('turns a missing record on update into 404', async () => {
    prisma.inquiry.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Record not found', {
        code: 'P2025',
        clientVersion: 'test',
      }),
    );

    await expect(service.updateStatus(7, 'done')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
