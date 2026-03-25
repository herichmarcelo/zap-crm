import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Attendance } from '../entities/attendance.entity';
import { Message } from '../entities/message.entity';
import { BusinessHour } from '../entities/business-hour.entity';
import { normalizeTimeString } from '../settings/business-hours.service';

export type IndicatorsResponse = {
  cards: {
    pendingBefore: number;
    newInPeriod: number;
    completedInPeriod: number;
    pendingAfter: number;
  };
  capacity: {
    days: Array<{
      date: string;
      newCount: number;
      completedCount: number;
      backlog: number;
    }>;
  };
  averages: {
    avgNewPerDay: number;
    avgCompletedPerDay: number;
    performancePercent: number | null;
  };
  waitTime: {
    averageMinutes: number | null;
    daily: Array<{ date: string; avgMinutes: number; count: number }>;
  };
  meta: {
    startDate: string;
    endDate: string;
    teamId: number | null;
    daysInPeriod: number;
  };
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function timeToMinutes(t: string): number {
  const n = normalizeTimeString(t);
  const [hh, mm, ss] = n.split(':').map((x) => parseInt(x, 10));
  return hh * 60 + mm + (ss || 0) / 60;
}

function parseDayKey(isoDate: string): { y: number; m: number; d: number } {
  const [y, m, d] = isoDate.split('-').map((x) => parseInt(x, 10));
  return { y, m: m - 1, d };
}

function addCalendarDays(isoDate: string, delta: number): string {
  const { y, m, d } = parseDayKey(isoDate);
  const dt = new Date(Date.UTC(y, m, d + delta));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function normalizeDayKey(v: unknown): string {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'string') return v.trim().slice(0, 10);
  return String(v).slice(0, 10);
}

function eachDayInclusive(startIso: string, endIso: string): string[] {
  const out: string[] = [];
  let cur = startIso;
  for (let i = 0; i < 400 && cur <= endIso; i++) {
    out.push(cur);
    if (cur === endIso) break;
    cur = addCalendarDays(cur, 1);
  }
  return out;
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Attendance)
    private readonly attendanceRepository: Repository<Attendance>,
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    @InjectRepository(BusinessHour)
    private readonly businessHourRepository: Repository<BusinessHour>,
    private readonly dataSource: DataSource,
  ) {}

  private isPostgres(): boolean {
    return String(this.dataSource.options.type) === 'postgres';
  }

  /**
   * Data local (YYYY-MM-DD) a partir de timestamp.
   * No Postgres, nomes camelCase precisam de aspas; sem aspas, `a.createdAt` vira `a.createdat` e quebra o GROUP BY.
   */
  private dateExpr(qualifiedColumn: string): string {
    if (!this.isPostgres()) {
      return `date(${qualifiedColumn})`;
    }
    const dot = qualifiedColumn.indexOf('.');
    if (dot === -1) {
      return `${qualifiedColumn}::date`;
    }
    const alias = qualifiedColumn.slice(0, dot);
    const col = qualifiedColumn.slice(dot + 1);
    return `"${alias}"."${col}"::date`;
  }

  private applyTeamFilter(qb: ReturnType<Repository<Attendance>['createQueryBuilder']>, teamId?: number | null) {
    if (teamId != null && Number.isFinite(teamId) && teamId > 0) {
      qb.andWhere('team.id = :teamId', { teamId });
    }
  }

  /**
   * Soma milissegundos "úteis" entre dois instantes, usando grade semanal + almoço.
   * Sem linhas em business_hours → retorna diferença civil total.
   */
  async businessMsBetween(start: Date, end: Date): Promise<number> {
    if (!(start instanceof Date) || !(end instanceof Date) || start >= end) return 0;

    const rows = await this.businessHourRepository.find({ order: { dayOfWeek: 'ASC' } });
    if (!rows.length) return end.getTime() - start.getTime();

    const tz = String(rows[0].timezone ?? 'America/Sao_Paulo').trim() || 'America/Sao_Paulo';
    const byDow = new Map(rows.map((r) => [r.dayOfWeek, r]));

    let total = 0;
    const stepMs = 60_000;
    let cur = new Date(start.getTime());
    const cap = new Date(end.getTime());

    while (cur < cap) {
      const wd = this.weekdayInTz(cur, tz);
      const row = byDow.get(wd);
      const next = new Date(Math.min(cur.getTime() + stepMs, cap.getTime()));

      if (row && row.isActive) {
        const minsCur = this.minutesOfDayInTz(cur, tz);
        const minsNext = next > cur ? this.minutesOfDayInTz(new Date(next.getTime() - 1), tz) : minsCur;

        const startB = timeToMinutes(row.startTime);
        const endB = timeToMinutes(row.endTime);
        const lunchS = timeToMinutes(row.lunchStart);
        const lunchE = timeToMinutes(row.lunchEnd);

        const segOverlap = (a0: number, a1: number, b0: number, b1: number) => {
          const lo = Math.max(a0, b0);
          const hi = Math.min(a1, b1);
          return Math.max(0, hi - lo);
        };

        const span = Math.max(0, minsNext - minsCur) || 1;
        let add = 0;
        if (minsNext >= minsCur) {
          add += segOverlap(minsCur, minsNext, startB, endB);
          if (lunchE > lunchS) {
            add -= segOverlap(minsCur, minsNext, lunchS, lunchE);
          }
        }
        total += (add / span) * (next.getTime() - cur.getTime());
      } else {
        total += 0;
      }

      cur = next;
    }

    return Math.max(0, Math.round(total));
  }

  private weekdayInTz(d: Date, timeZone: string): number {
    let tz = timeZone;
    try {
      Intl.DateTimeFormat(undefined, { timeZone: tz });
    } catch {
      tz = 'America/Sao_Paulo';
    }
    const wd = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(d);
    const map: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return map[wd] ?? 0;
  }

  private minutesOfDayInTz(d: Date, timeZone: string): number {
    let tz = timeZone;
    try {
      Intl.DateTimeFormat(undefined, { timeZone: tz });
    } catch {
      tz = 'America/Sao_Paulo';
    }
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    let h = 0;
    let m = 0;
    for (const p of parts) {
      if (p.type === 'hour') h = parseInt(p.value, 10) || 0;
      if (p.type === 'minute') m = parseInt(p.value, 10) || 0;
    }
    return h * 60 + m;
  }

  async getIndicators(params: {
    startDate: string;
    endDate: string;
    teamId?: string | null;
  }): Promise<IndicatorsResponse> {
    const startRaw = String(params.startDate || '').trim();
    const endRaw = String(params.endDate || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startRaw) || !/^\d{4}-\d{2}-\d{2}$/.test(endRaw)) {
      throw new BadRequestException('startDate e endDate devem estar no formato YYYY-MM-DD');
    }
    if (startRaw > endRaw) {
      throw new BadRequestException('startDate não pode ser maior que endDate');
    }

    const teamIdParsed =
      params.teamId != null && String(params.teamId).trim() !== ''
        ? Number(params.teamId)
        : null;
    const teamId =
      teamIdParsed != null && Number.isFinite(teamIdParsed) && teamIdParsed > 0
        ? teamIdParsed
        : null;

    const start = new Date(`${startRaw}T00:00:00.000Z`);
    const end = new Date(`${endRaw}T23:59:59.999Z`);

    const daysList = eachDayInclusive(startRaw, endRaw);
    const daysInPeriod = daysList.length;

    const base = () =>
      this.attendanceRepository
        .createQueryBuilder('a')
        .innerJoin('a.conversation', 'c')
        .leftJoin('c.team', 'team');

    const pendingBeforeQ = base()
      .where('a.createdAt < :start', { start })
      .andWhere('(a.closedAt IS NULL OR a.closedAt >= :start)', { start });
    this.applyTeamFilter(pendingBeforeQ, teamId);
    const pendingBefore = await pendingBeforeQ.getCount();

    const newQ = base()
      .where('a.createdAt >= :start', { start })
      .andWhere('a.createdAt <= :end', { end });
    this.applyTeamFilter(newQ, teamId);
    const newInPeriod = await newQ.getCount();

    const completedQ = base()
      .where('a.closedAt IS NOT NULL')
      .andWhere('a.closedAt >= :start', { start })
      .andWhere('a.closedAt <= :end', { end });
    this.applyTeamFilter(completedQ, teamId);
    const completedInPeriod = await completedQ.getCount();

    const pendingAfterQ = base()
      .where('a.createdAt <= :end', { end })
      .andWhere('(a.closedAt IS NULL OR a.closedAt > :end)', { end });
    this.applyTeamFilter(pendingAfterQ, teamId);
    const pendingAfter = await pendingAfterQ.getCount();

    const newByDayRaw = await this.newCompletedByDay(start, end, teamId, 'created');
    const completedByDayRaw = await this.newCompletedByDay(start, end, teamId, 'closed');

    const newByDay = new Map(newByDayRaw.map((r) => [r.d, Number(r.cnt)]));
    const completedByDay = new Map(completedByDayRaw.map((r) => [r.d, Number(r.cnt)]));

    let backlog = pendingBefore;
    const capacityDays = daysList.map((dateKey) => {
      const nc = newByDay.get(dateKey) ?? 0;
      const cc = completedByDay.get(dateKey) ?? 0;
      backlog += nc - cc;
      return {
        date: dateKey,
        newCount: nc,
        completedCount: cc,
        backlog,
      };
    });

    const avgNewPerDay = daysInPeriod > 0 ? newInPeriod / daysInPeriod : 0;
    const avgCompletedPerDay = daysInPeriod > 0 ? completedInPeriod / daysInPeriod : 0;
    const performancePercent =
      newInPeriod > 0 ? Math.round((completedInPeriod / newInPeriod) * 1000) / 10 : null;

    const { averageMinutes, daily: waitDaily } = await this.computeWaitTimeSeries(
      start,
      end,
      teamId,
      daysList,
    );

    return {
      cards: {
        pendingBefore,
        newInPeriod,
        completedInPeriod,
        pendingAfter,
      },
      capacity: { days: capacityDays },
      averages: {
        avgNewPerDay: Math.round(avgNewPerDay * 100) / 100,
        avgCompletedPerDay: Math.round(avgCompletedPerDay * 100) / 100,
        performancePercent,
      },
      waitTime: {
        averageMinutes,
        daily: waitDaily,
      },
      meta: {
        startDate: startRaw,
        endDate: endRaw,
        teamId,
        daysInPeriod,
      },
    };
  }

  private async newCompletedByDay(
    start: Date,
    end: Date,
    teamId: number | null,
    mode: 'created' | 'closed',
  ): Promise<Array<{ d: string; cnt: string | number }>> {
    const col = mode === 'created' ? 'a.createdAt' : 'a.closedAt';
    const qb = this.attendanceRepository
      .createQueryBuilder('a')
      .innerJoin('a.conversation', 'c')
      .leftJoin('c.team', 'team')
      .select(this.dateExpr(col), 'd')
      .addSelect('COUNT(*)', 'cnt')
      .where(mode === 'created' ? 'a.createdAt >= :start AND a.createdAt <= :end' : 'a.closedAt IS NOT NULL AND a.closedAt >= :start AND a.closedAt <= :end', {
        start,
        end,
      })
      .groupBy(this.dateExpr(col))
      .orderBy(this.dateExpr(col), 'ASC');

    this.applyTeamFilter(qb, teamId);

    const raw = await qb.getRawMany();
    return raw.map((r) => ({
      d: normalizeDayKey((r as any).d),
      cnt: (r as any).cnt,
    }));
  }

  private async computeWaitTimeSeries(
    start: Date,
    end: Date,
    teamId: number | null,
    daysList: string[],
  ): Promise<{
    averageMinutes: number | null;
    daily: Array<{ date: string; avgMinutes: number; count: number }>;
  }> {
    const qb = this.attendanceRepository
      .createQueryBuilder('a')
      .innerJoin('a.conversation', 'c')
      .leftJoin('c.team', 'team')
      .where('a.createdAt >= :start', { start })
      .andWhere('a.createdAt <= :end', { end })
      .select('c.id', 'cid');

    this.applyTeamFilter(qb, teamId);

    const raw = await qb.getRawMany();
    const convIds = [
      ...new Set(
        raw
          .map((r) => Number((r as { cid?: unknown }).cid))
          .filter((id) => Number.isFinite(id) && id > 0),
      ),
    ];

    if (!convIds.length) {
      return {
        averageMinutes: null,
        daily: daysList.map((date) => ({ date, avgMinutes: 0, count: 0 })),
      };
    }

    const msgs = await this.messageRepository
      .createQueryBuilder('m')
      .where('m.conversationId IN (:...ids)', { ids: convIds })
      .andWhere('m.isInternalNote = :f', { f: false })
      .andWhere('m.isSystemEvent = :s', { s: false })
      .orderBy('m.timestamp', 'ASC')
      .getMany();

    const byConv = new Map<number, Message[]>();
    for (const m of msgs) {
      const cid = (m as any).conversationId;
      if (!cid) continue;
      if (!byConv.has(cid)) byConv.set(cid, []);
      byConv.get(cid)!.push(m);
    }

    const waits: { minutes: number; dayKey: string }[] = [];

    for (const convId of convIds) {
      const list = byConv.get(convId) || [];
      const firstClient = list.find((m) => !m.fromMe);
      const firstReply = list.find((m) => m.fromMe);
      if (!firstClient || !firstReply) continue;
      const t0 = new Date(firstClient.timestamp);
      const t1 = new Date(firstReply.timestamp);
      if (t1 <= t0) continue;

      const bizMs = await this.businessMsBetween(t0, t1);
      const minutes = bizMs / 60_000;
      const dayKey = `${t0.getUTCFullYear()}-${pad2(t0.getUTCMonth() + 1)}-${pad2(t0.getUTCDate())}`;
      waits.push({ minutes, dayKey });
    }

    const byDay = new Map<string, { sum: number; n: number }>();
    for (const w of waits) {
      const cur = byDay.get(w.dayKey) ?? { sum: 0, n: 0 };
      cur.sum += w.minutes;
      cur.n += 1;
      byDay.set(w.dayKey, cur);
    }

    const daily = daysList.map((date) => {
      const v = byDay.get(date);
      if (!v || v.n === 0) return { date, avgMinutes: 0, count: 0 };
      return { date, avgMinutes: Math.round((v.sum / v.n) * 10) / 10, count: v.n };
    });

    const sumAll = waits.reduce((s, w) => s + w.minutes, 0);
    const averageMinutes =
      waits.length > 0 ? Math.round((sumAll / waits.length) * 10) / 10 : null;

    return { averageMinutes, daily };
  }
}
