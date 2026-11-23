import { Test } from '@nestjs/testing';
import { InquiriesService } from './inquiries.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('InquiriesService', () => {
  let service: InquiriesService;
  const prisma = {
    inquiry: {
      findMany: vi.fn()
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
    const rows = [{ id: 1, name: 'Chair' }];
    prisma.inquiry.findMany.mockResolvedValue(rows);

    await expect(service.findAll()).resolves.toEqual(rows);

    expect(prisma.inquiry.findMany).toHaveBeenCalledWith({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  });
});
