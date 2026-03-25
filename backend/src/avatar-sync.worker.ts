import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ChatService } from './chat.service';

/**
 * Atualização diária: busca URL no WhatsMiau, baixa a imagem e grava em MinIO/disco (`fetchAndSaveContactAvatar`).
 * Padrão: 03:00 (cron do servidor). Sobrescreva com AVATAR_SYNC_CRON (ex.: `0 4 * * *`).
 */
@Injectable()
export class AvatarSyncWorker {
  private readonly logger = new Logger(AvatarSyncWorker.name);

  constructor(private readonly chatService: ChatService) {}

  @Cron(process.env.AVATAR_SYNC_CRON || '0 3 * * *')
  async runDailyAvatarSync(): Promise<void> {
    const batch = Math.min(200, Math.max(10, parseInt(process.env.AVATAR_SYNC_BATCH || '80', 10) || 80));
    const hours = Math.min(168, Math.max(1, parseInt(process.env.AVATAR_SYNC_MAX_AGE_HOURS || '24', 10) || 24));
    /** Quantas rodadas de `batch` por noite (varre `contact` até não haver mais linhas “stale” ou atingir o teto). */
    const maxRounds = Math.min(500, Math.max(1, parseInt(process.env.AVATAR_SYNC_MAX_ROUNDS || '200', 10) || 200));
    try {
      let totalProcessed = 0;
      let totalUpdated = 0;
      let totalFailed = 0;
      let batchesRun = 0;
      let lastBatchProcessed = 0;
      for (let i = 0; i < maxRounds; i++) {
        const r = await this.chatService.syncStaleContactAvatars({ batchSize: batch, maxAgeHours: hours });
        batchesRun++;
        lastBatchProcessed = r.processed;
        totalProcessed += r.processed;
        totalUpdated += r.updated;
        totalFailed += r.failed;
        if (r.processed === 0) break;
      }
      const hitRoundCap = batchesRun === maxRounds && lastBatchProcessed > 0;
      this.logger.log(
        `Avatar URL sync: table=contact batches=${batchesRun} hitRoundCap=${hitRoundCap} ` +
          `processed=${totalProcessed} updated=${totalUpdated} failed=${totalFailed}`,
      );
    } catch (e) {
      this.logger.error('Avatar URL sync failed', e instanceof Error ? e.stack : e);
    }
  }
}
