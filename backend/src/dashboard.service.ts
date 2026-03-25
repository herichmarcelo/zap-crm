import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Between } from 'typeorm';
import { Message } from './entities/message.entity';
import { Contact } from './entities/contact.entity';
import { Conversation } from './entities/conversation.entity';
import { WhatsAppInstance } from './entities/whatsapp-instance.entity';
import { ScheduledMessage } from './entities/scheduled-message.entity';
import { CsatRating } from './entities/csat-rating.entity';
import { ChatbotSession } from './entities/chatbot-session.entity';
import { ReportsService } from './reports/reports.service';

export type DashboardSummary = {
  periodDays: number;
  range: { startDate: string; endDate: string };
  kpis: {
    sent: number;
    received: number;
    failed: number;
    aiConversations: number;
    instances: number;
  };
  contacts: {
    total: number;
    newInPeriod: number;
  };
  scheduling: {
    pending: number;
    completedInPeriod: number;
  };
  funnel: {
    novos: number;
    qualificados: number;
    negociacao: number;
    ganhos: number;
    perdidos: number;
  };
  attendanceCards: {
    pendingBefore: number;
    newInPeriod: number;
    completedInPeriod: number;
    pendingAfter: number;
  };
  messagesByDay: Array<{ date: string; sent: number; received: number }>;
  distribution: {
    total: number;
    sentPct: number;
    receivedPct: number;
    failedPct: number;
  };
  csat: {
    average: number | null;
    totalRatings: number;
    byScore: Record<1 | 2 | 3 | 4 | 5, number>;
  };
  campaigns: Array<{ id: string; name: string; createdAt: string }>;
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toLocalYmd(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function eachDayInclusive(startIso: string, endIso: string): string[] {
  const out: string[] = [];
  const [ys, ms, ds] = startIso.split('-').map((x) => parseInt(x, 10));
  const [ye, me, de] = endIso.split('-').map((x) => parseInt(x, 10));
  let cur = new Date(ys, ms - 1, ds);
  const end = new Date(ye, me - 1, de);
  for (let i = 0; i < 400 && cur <= end; i++) {
    out.push(toLocalYmd(cur));
    cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1);
  }
  return out;
}

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    @InjectRepository(Contact)
    private readonly contactRepository: Repository<Contact>,
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(WhatsAppInstance)
    private readonly instanceRepository: Repository<WhatsAppInstance>,
    @InjectRepository(ScheduledMessage)
    private readonly scheduledRepository: Repository<ScheduledMessage>,
    @InjectRepository(CsatRating)
    private readonly csatRepository: Repository<CsatRating>,
    @InjectRepository(ChatbotSession)
    private readonly chatbotSessionRepository: Repository<ChatbotSession>,
    private readonly dataSource: DataSource,
    private readonly reportsService: ReportsService,
  ) {}

  private isPostgres(): boolean {
    return String(this.dataSource.options.type) === 'postgres';
  }

  private dayKeyExpr(alias: string): string {
    return this.isPostgres() ? `CAST(${alias}.timestamp AS DATE)` : `date(${alias}.timestamp)`;
  }

  async getSummary(periodDays: number): Promise<DashboardSummary> {
    const days = Math.min(90, Math.max(1, Math.floor(periodDays) || 30));
    const end = new Date();
    const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - (days - 1));
    const startDate = toLocalYmd(start);
    const endDate = toLocalYmd(end);
    const rangeStart = new Date(`${startDate}T00:00:00.000`);
    const rangeEnd = new Date(`${endDate}T23:59:59.999`);

    const indicators = await this.reportsService.getIndicators({
      startDate,
      endDate,
      teamId: undefined,
    });

    const [sent, received, failedScheduled, instances, contactsTotal, contactsNew, pendingSched, completedSched] =
      await Promise.all([
        this.messageRepository.count({
          where: {
            timestamp: Between(rangeStart, rangeEnd),
            fromMe: true,
            isInternalNote: false,
            isSystemEvent: false,
          },
        }),
        this.messageRepository.count({
          where: {
            timestamp: Between(rangeStart, rangeEnd),
            fromMe: false,
            isInternalNote: false,
            isSystemEvent: false,
          },
        }),
        this.scheduledRepository.count({
          where: {
            status: 'error',
            createdAt: Between(rangeStart, rangeEnd),
          },
        }),
        this.instanceRepository.count(),
        this.contactRepository.count(),
        this.contactRepository.count({
          where: { createdAt: Between(rangeStart, rangeEnd) },
        }),
        this.scheduledRepository.count({ where: { status: 'pending' } }),
        this.scheduledRepository.count({
          where: { status: 'sent', createdAt: Between(rangeStart, rangeEnd) },
        }),
      ]);

    const aiConversations = await this.chatbotSessionRepository
      .createQueryBuilder('s')
      .where('s.createdAt >= :rs', { rs: rangeStart })
      .andWhere('s.createdAt <= :re', { re: rangeEnd })
      .getCount();

    const [novos, qualificados, negociacao, ganhos, perdidos] = await Promise.all([
      this.conversationRepository.count({ where: { kanbanStatus: 'new' } }),
      this.conversationRepository.count({ where: { kanbanStatus: 'in_progress' } }),
      this.conversationRepository.count({ where: { kanbanStatus: 'waiting' } }),
      this.conversationRepository.count({ where: { kanbanStatus: 'finished' } }),
      this.conversationRepository.count({ where: { status: 'closed' } }),
    ]);

    const dayKey = this.dayKeyExpr('m');
    const rawDays = await this.messageRepository
      .createQueryBuilder('m')
      .select(dayKey, 'd')
      .addSelect('SUM(CASE WHEN m.fromMe = true THEN 1 ELSE 0 END)', 'sent')
      .addSelect('SUM(CASE WHEN m.fromMe = false THEN 1 ELSE 0 END)', 'received')
      .where('m.timestamp >= :rs', { rs: rangeStart })
      .andWhere('m.timestamp <= :re', { re: rangeEnd })
      .andWhere('m.isInternalNote = :f', { f: false })
      .andWhere('m.isSystemEvent = :s', { s: false })
      .groupBy(dayKey)
      .orderBy(dayKey, 'ASC')
      .getRawMany();

    const byDay = new Map<string, { sent: number; received: number }>();
    for (const row of rawDays) {
      const key = String((row as { d: unknown }).d).slice(0, 10);
      byDay.set(key, {
        sent: Number((row as { sent?: string }).sent) || 0,
        received: Number((row as { received?: string }).received) || 0,
      });
    }

    const dayList = eachDayInclusive(startDate, endDate);
    const messagesByDay = dayList.map((date) => {
      const v = byDay.get(date) ?? { sent: 0, received: 0 };
      return { date, sent: v.sent, received: v.received };
    });

    const totalMsg = sent + received;
    const totalWithFails = totalMsg + failedScheduled;
    const distribution = {
      total: totalWithFails,
      sentPct: totalWithFails > 0 ? Math.round((sent / totalWithFails) * 1000) / 10 : 0,
      receivedPct: totalWithFails > 0 ? Math.round((received / totalWithFails) * 1000) / 10 : 0,
      failedPct: totalWithFails > 0 ? Math.round((failedScheduled / totalWithFails) * 1000) / 10 : 0,
    };

    const csatRows = await this.csatRepository
      .createQueryBuilder('r')
      .where('r.createdAt >= :rs', { rs: rangeStart })
      .andWhere('r.createdAt <= :re', { re: rangeEnd })
      .getMany();

    const byScore: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    for (const r of csatRows) {
      const s = Math.min(5, Math.max(1, Math.round(Number(r.score))));
      if (s >= 1 && s <= 5) {
        byScore[s as 1 | 2 | 3 | 4 | 5] += 1;
        sum += s;
      }
    }
    const n = csatRows.length;
    const csat = {
      average: n > 0 ? Math.round((sum / n) * 10) / 10 : null,
      totalRatings: n,
      byScore,
    };

    return {
      periodDays: days,
      range: { startDate, endDate },
      kpis: {
        sent,
        received,
        failed: failedScheduled,
        aiConversations,
        instances,
      },
      contacts: { total: contactsTotal, newInPeriod: contactsNew },
      scheduling: { pending: pendingSched, completedInPeriod: completedSched },
      funnel: { novos, qualificados, negociacao, ganhos, perdidos },
      attendanceCards: { ...indicators.cards },
      messagesByDay,
      distribution,
      csat,
      campaigns: [],
    };
  }
}
