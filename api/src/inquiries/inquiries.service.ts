import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Status } from '../generated/prisma/enums.js';
import { Prisma } from '../generated/prisma/client.js';
import { CreateInquiryBody, ListInquiriesQuery } from '@inquiry-admin/shared';

@Injectable()
export class InquiriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll({ q, status, page, pageSize }: ListInquiriesQuery) {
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
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.inquiry.count({ where }),
    ]);

    return { inquiries, total, page, pageSize };
  }

  async findOne(id: number) {
    const inquiry = await this.prisma.inquiry.findUnique({
      where: { id },
      include: {
        notes: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] },
        statusChanges: { orderBy: [{ changedAt: 'desc' }, { id: 'desc' }] },
      },
    });

    if (!inquiry) throw new NotFoundException(`Inquiry ${id} not found`);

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

  async updateStatus(id: number, status: Status) {
    try {
      return await this.prisma.inquiry.update({
        where: { id },
        data: { status },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(`Inquiry ${id} not found`);
      }
      throw error;
    }
  }
}
