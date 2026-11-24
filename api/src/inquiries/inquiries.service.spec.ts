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
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const module = await Test.createTestingModule({
      providers: [
        InquiriesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(InquiriesService);
  });

  it('returns inquiry sorted by time of creation', async () => {
    const rows = [makeInquiry({ id: 1 }), makeInquiry({ id: 1 })];
    prisma.inquiry.findMany.mockResolvedValue(rows);

    await expect(service.findAll()).resolves.toEqual(rows);

    expect(prisma.inquiry.findMany).toHaveBeenCalledWith({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  });

  it('returns inquiry detail', async () => {
    const row = makeInquiry({ id: 5 });
    prisma.inquiry.findUnique.mockResolvedValue(row);

    await expect(service.findOne(5)).resolves.toEqual(row);

    expect(prisma.inquiry.findUnique).toHaveBeenCalledWith({
      where: { id: 5 },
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
