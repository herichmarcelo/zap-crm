import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ChatService } from './chat.service';

/**
 * Dispara o processamento de agendamentos (equivalente ao loop em internal/scheduler/worker.go).
 */
@Injectable()
export class ScheduledMessagesWorker {
  private readonly logger = new Logger(ScheduledMessagesWorker.name);

  constructor(private readonly chatService: ChatService) {}

  @Cron(CronExpression.EVERY_30_SECONDS)
  async runDueScheduledMessages(): Promise<void> {
    try {
      await this.chatService.processDueScheduledMessages();
    } catch (e) {
      this.logger.error('processDueScheduledMessages failed', e instanceof Error ? e.stack : e);
    }
  }
}
