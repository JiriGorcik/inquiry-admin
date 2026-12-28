import { Module } from '@nestjs/common';
import { InquiriesController } from './inquiries.controller.js';
import { InquiriesService } from './inquiries.service.js';
import { InquiryCacheService } from './inquiry-cache.service.js';

@Module({
  controllers: [InquiriesController],
  providers: [InquiriesService, InquiryCacheService],
})
export class InquiriesModule {}
