import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { InquiriesModule } from './inquiries/inquiries.module.js';

@Module({
  imports: [PrismaModule, InquiriesModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
