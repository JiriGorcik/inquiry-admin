import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { InquiriesService } from './inquiries.service.js';
import {
  type CreateInquiryBody,
  createInquirySchema,
  type CreateNoteBody,
  createNoteSchema,
  type ListInquiriesQuery,
  listInquiriesSchema,
  type UpdateStatusBody,
  updateStatusSchema,
} from '@inquiry-admin/shared';

@Controller('inquiries')
export class InquiriesController {
  constructor(private readonly inquiriesService: InquiriesService) {}

  @Get()
  async listInquiries(
    @Query({ schema: listInquiriesSchema }) query: ListInquiriesQuery,
  ) {
    return this.inquiriesService.findAll(query);
  }

  @Get(':id')
  async getInquire(@Param('id', ParseIntPipe) id: number) {
    return { inquiry: await this.inquiriesService.findOne(id) };
  }

  @Post()
  async createInquiry(
    @Body({ schema: createInquirySchema }) body: CreateInquiryBody,
  ) {
    return {
      inquiry: await this.inquiriesService.createInquiry(body),
    };
  }

  @Post(':id/notes')
  async createNote(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: createNoteSchema })
    body: CreateNoteBody,
  ) {
    return {
      note: await this.inquiriesService.createNote(id, body),
    };
  }

  @Patch(':id')
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateStatusSchema }) body: UpdateStatusBody,
  ) {
    return {
      inquiry: await this.inquiriesService.updateStatus(id, body.status),
    };
  }
}
