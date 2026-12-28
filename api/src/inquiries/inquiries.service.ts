import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Status } from '../generated/prisma/enums.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  CreateInquiryBody,
  CreateNoteBody,
  ListInquiriesQuery,
} from '@inquiry-admin/shared';
import { InquiryCacheService } from './inquiry-cache.service.js';

@Injectable()
export class InquiriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: InquiryCacheService,
  ) {}

  async findAll({
    q,
    status,
    page,
    pageSize,
    sort,
    order,
  }: ListInquiriesQuery) {
    const where: Prisma.InquiryWhereInput = { status };

    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [inquiries, total] = await this.prisma.$transaction([
      this.prisma.inquiry.findMany({
        where,
        include: { _count: { select: { notes: true } } },
        orderBy: [{ [sort]: order }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.inquiry.count({ where }),
    ]);

    const inquiriesWithCount = inquiries.map(({ _count, ...inquiry }) => ({
      ...inquiry,
      noteCount: _count.notes,
    }));

    return { inquiries: inquiriesWithCount, total, page, pageSize };
  }

  async findOne(id: number) {
    const cached = await this.cache.get(id);
    if (cached) return cached;

    const inquiry = await this.prisma.inquiry.findUnique({
      where: { id },
      include: {
        notes: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] },
        statusChanges: { orderBy: [{ changedAt: 'desc' }, { id: 'desc' }] },
      },
    });
    if (!inquiry) throw new NotFoundException(`Inquiry ${id} not found`);

    await this.cache.save(id, inquiry);
    return inquiry;
  }

  async createInquiry(body: CreateInquiryBody) {
    return this.prisma.inquiry.create({
      data: {
        ...body,
        status: 'new',
        statusChanges: { create: { status: 'new' } },
      },
    });
  }

  async createNote(id: number, body: CreateNoteBody) {
    try {
      const note = await this.prisma.note.create({
        data: {
          ...body,
          inquiryId: id,
        },
      });
      await this.cache.delete(id);
      return note;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new NotFoundException(`Inquiry ${id} not found`);
      }
      throw error;
    }
  }

  async updateStatus(id: number, status: Status) {
    const inquiry = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.inquiry.updateMany({
        where: { id, status: { not: status } },
        data: { status },
      });

      if (count === 1) {
        await tx.statusChange.create({ data: { inquiryId: id, status } });
      }

      const inquiry = await tx.inquiry.findUnique({ where: { id } });
      if (!inquiry) throw new NotFoundException(`Inquiry ${id} not found`);

      return inquiry;
    });

    await this.cache.delete(id);
    return inquiry;
  }
}
