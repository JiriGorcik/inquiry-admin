import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import { InquiriesService } from './inquiries.service.js';
import {
  type UpdateStatusBody,
  updateStatusSchema,
} from './inquiries.schemas.js';

@Controller('inquiries')
export class InquiriesController {
  constructor(private readonly inquiriesService: InquiriesService) {}

  @Get()
  async listInquiries() {
    const inquiries = await this.inquiriesService.findAll();
    return { inquiries };
  }

  @Get(':id')
  async getInquire(@Param('id', ParseIntPipe) id: number) {
    return { inquiry: await this.inquiriesService.findOne(id) };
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
