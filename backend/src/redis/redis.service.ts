import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private memoryCache = new Map<string, { value: string; expiry: number }>();

  async onModuleInit() {
    const redisUrl = process.env.REDIS_URL;
    if (redisUrl) {
      try {
        this.client = new Redis(redisUrl);
        this.logger.log('Connected to Redis successfully');
      } catch (err) {
        this.logger.error('Failed to connect to Redis, falling back to memory cache', err);
        this.client = null;
      }
    } else {
      this.logger.log('No REDIS_URL provided. Using in-memory cache simulator');
    }
  }

  async set(key: string, value: string, expireSeconds: number): Promise<void> {
    if (this.client) {
      await this.client.set(key, value, 'EX', expireSeconds);
    } else {
      const expiry = Date.now() + expireSeconds * 1000;
      this.memoryCache.set(key, { value, expiry });
    }
  }

  async get(key: string): Promise<string | null> {
    if (this.client) {
      return this.client.get(key);
    } else {
      const record = this.memoryCache.get(key);
      if (!record) return null;
      if (Date.now() > record.expiry) {
        this.memoryCache.delete(key);
        return null;
      }
      return record.value;
    }
  }

  async del(key: string): Promise<void> {
    if (this.client) {
      await this.client.del(key);
    } else {
      this.memoryCache.delete(key);
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit();
    }
  }
}
