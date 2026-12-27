import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { createClient } from 'redis';

const CONNECT_WAIT_MS = 1000;

/**
 * The one Redis connection of the app, shared like PrismaService.
 *
 * The app has to start and work without Redis too. So the start waits for it only a moment, and
 * while Redis is down, every command fails at once instead of waiting. The client keeps trying to
 * reconnect in the background.
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private isDown = false;

  readonly client = createClient({
    url: process.env.REDIS_URL,
    disableOfflineQueue: true,
    socket: { connectTimeout: CONNECT_WAIT_MS },
  });

  constructor() {
    // Without a listener, an error of the connection would stop the whole app.
    this.client.on('error', (error: Error) => {
      if (!this.isDown) this.logger.warn(`Redis is down: ${error.message || error.name}`);
      this.isDown = true;
    });
    this.client.on('ready', () => {
      this.isDown = false;
      this.logger.log('Connected to Redis');
    });
  }

  async onModuleInit(): Promise<void> {
    const connected = this.client.connect().catch(() => undefined);
    let timer: NodeJS.Timeout | undefined;
    const waited = new Promise((resolve) => {
      timer = setTimeout(resolve, CONNECT_WAIT_MS);
    });
    await Promise.race([connected, waited]);
    clearTimeout(timer);
  }

  onModuleDestroy(): void {
    if (this.client.isOpen) this.client.destroy();
  }
}
