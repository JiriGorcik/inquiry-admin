import { Controller, Get } from '@nestjs/common';
import { InquiriesService } from './inquiries.service.js';

@Controller('inquiries')
export class InquiriesController {
  constructor(private readonly inquiriesService: InquiriesService) {}

  @Get()
  async listInquiries() {
    const inquiries = await this.inquiriesService.findAll();
    return { inquiries };
  }
}
