import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../redis/redis.service.js';
import { InquiryDetail } from '@inquiry-admin/shared';

@Injectable()
export class InquiryCacheService {
  private readonly logger = new Logger(InquiryCacheService.name);

  constructor(private readonly redis: RedisService) {}

  async get(id: number): Promise<InquiryDetail | null> {
    try {
      const saved = await this.redis.client.get(`inquiry:${id}`);
      if (!saved) {
        this.logger.log(`miss inquiry:${id}`);
        return null;
      }
      this.logger.log(`hit inquiry:${id}`);
      return JSON.parse(saved) as InquiryDetail;
    } catch (error) {
      this.logger.warn(`Getting inquiry:${id} failed: ${String(error)}`);
      return null;
    }
  }

  async save(id: number, inquiry: object): Promise<void> {
    try {
      await this.redis.client.set(`inquiry:${id}`, JSON.stringify(inquiry), {
        expiration: { type: 'EX', value: 60 },
      });
    } catch (error) {
      this.logger.warn(`Saving inquiry:${id} failed: ${String(error)}`);
    }
  }

  async delete(id: number): Promise<void> {
    try {
      await this.redis.client.del(`inquiry:${id}`);
    } catch (error) {
      this.logger.warn(`Deleting inquiry:${id} failed: ${String(error)}`);
    }
  }
}
