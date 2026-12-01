import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Status } from '../generated/prisma/enums.js';
import { Prisma } from '../generated/prisma/client.js';
import { CreateInquiryBody } from './inquiries.schemas.js';

@Injectable()
export class InquiriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.inquiry.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  async findOne(id: number) {
    const inquiry = await this.prisma.inquiry.findUnique({ where: { id } });
    if (!inquiry) throw new NotFoundException(`Inquiry ${id} not found`);

    return inquiry;
  }

  async createInquiry(body: CreateInquiryBody) {
    return this.prisma.inquiry.create({
      data: { ...body, status: 'new' },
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
