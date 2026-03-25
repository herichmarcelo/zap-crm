import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BusinessHour } from '../entities/business-hour.entity';
import { CrmSettings } from '../entities/crm-settings.entity';
import { Channel } from '../entities/channel.entity';
import { WhatsAppInstance } from '../entities/whatsapp-instance.entity';

export type BusinessHourRowDto = {
  dayOfWeek: number;
  isActive: boolean;
  startTime: string;
  lunchStart: string;
  lunchEnd: string;
  endTime: string;
};

export type BusinessHoursPayloadDto = {
  timezone: string;
  offlineAutoReplyEnabled: boolean;
  offlineMessage: string;
  hours: BusinessHourRowDto[];
};

const DEFAULT_TZ = 'America/Sao_Paulo';

const WEEKDAY_SHORT: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Normaliza "8:00" / "08:00:00" → HH:MM:SS */
export function normalizeTimeString(raw: string): string {
  const s = String(raw ?? '').trim();
  const m = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return '09:00:00';
  const hh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  const ss = m[3] != null ? Math.min(59, Math.max(0, parseInt(m[3], 10))) : 0;
  return `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`;
}

function timeToMinutes(t: string): number {
  const n = normalizeTimeString(t);
  const [hh, mm] = n.split(':').map((x) => parseInt(x, 10));
  return hh * 60 + mm;
}

function defaultHours(): BusinessHourRowDto[] {
  const rows: BusinessHourRowDto[] = [];
  for (let d = 0; d < 7; d++) {
    rows.push({
      dayOfWeek: d,
      isActive: true,
      startTime: '08:00:00',
      lunchStart: '12:00:00',
      lunchEnd: '13:00:00',
      endTime: '18:00:00',
    });
  }
  return rows;
}

@Injectable()
export class BusinessHoursService {
  constructor(
    @InjectRepository(BusinessHour)
    private readonly businessHourRepository: Repository<BusinessHour>,
    @InjectRepository(CrmSettings)
    private readonly crmSettingsRepository: Repository<CrmSettings>,
    @InjectRepository(Channel)
    private readonly channelRepository: Repository<Channel>,
    @InjectRepository(WhatsAppInstance)
    private readonly whatsappInstanceRepository: Repository<WhatsAppInstance>,
  ) {}

  private async getOrCreateCrmSettings(): Promise<CrmSettings> {
    const rows = await this.crmSettingsRepository.find({ take: 1 });
    if (rows.length) return rows[0];
    return this.crmSettingsRepository.save(
      this.crmSettingsRepository.create({
        protocolGateEnabled: false,
        protocolWelcomeMessageEnabled: true,
        offlineAutoReplyEnabled: false,
        offlineMessage:
          'Olá! No momento estamos em horário de descanso. Responderemos sua mensagem o mais breve possível.',
      }),
    );
  }

  /** Resolve canal ligado à instância WhatsApp (opcional; futuro: regras por canal). */
  async resolveChannelIdForInstance(instanceIdStr: string): Promise<number | null> {
    const inst = await this.whatsappInstanceRepository.findOne({
      where: { instanceId: String(instanceIdStr || '').trim() || 'main' },
    });
    if (!inst) return null;
    const ch = await this.channelRepository.findOne({
      where: { whatsappInstance: { id: inst.id } },
    });
    return ch?.id ?? null;
  }

  /**
   * Verifica se estamos dentro do expediente (manhã ou tarde, excluindo almoço).
   * Sem linhas na tabela → considera sempre aberto (não bloqueia o legado).
   * @param _channelId reservado para regras por canal
   */
  async checkAvailability(_channelId?: number | null): Promise<boolean> {
    const rows = await this.businessHourRepository.find({
      order: { dayOfWeek: 'ASC' },
    });
    if (!rows.length) return true;

    const tz = String(rows[0].timezone ?? DEFAULT_TZ).trim() || DEFAULT_TZ;
    const { dow, minutes } = this.getWallClockInTimezone(new Date(), tz);
    const row = rows.find((r) => r.dayOfWeek === dow);
    if (!row || !row.isActive) return false;

    const start = timeToMinutes(row.startTime);
    const end = timeToMinutes(row.endTime);
    const lunchS = timeToMinutes(row.lunchStart);
    const lunchE = timeToMinutes(row.lunchEnd);

    if (minutes < start || minutes >= end) return false;

    const hasLunchWindow = lunchE > lunchS;
    if (hasLunchWindow && minutes >= lunchS && minutes < lunchE) return false;

    return true;
  }

  async isWithinBusinessHoursForInstance(instanceId: string): Promise<boolean> {
    const channelId = await this.resolveChannelIdForInstance(instanceId);
    return this.checkAvailability(channelId);
  }

  private getWallClockInTimezone(date: Date, timeZone: string): {
    dow: number;
    minutes: number;
  } {
    let tz = String(timeZone || DEFAULT_TZ).trim() || DEFAULT_TZ;
    try {
      Intl.DateTimeFormat(undefined, { timeZone: tz });
    } catch {
      tz = DEFAULT_TZ;
    }

    const wd = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'short',
    }).format(date);
    const dow = WEEKDAY_SHORT[wd] ?? 0;

    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    let hour = 0;
    let minute = 0;
    for (const p of parts) {
      if (p.type === 'hour') hour = parseInt(p.value, 10) || 0;
      if (p.type === 'minute') minute = parseInt(p.value, 10) || 0;
    }
    return { dow, minutes: hour * 60 + minute };
  }

  async getFullConfig(): Promise<BusinessHoursPayloadDto> {
    const settings = await this.getOrCreateCrmSettings();
    const stored = await this.businessHourRepository.find({
      order: { dayOfWeek: 'ASC' },
    });
    const defaults = defaultHours();
    const byDay = new Map(stored.map((r) => [r.dayOfWeek, r]));
    const hours: BusinessHourRowDto[] = defaults.map((d) => {
      const s = byDay.get(d.dayOfWeek);
      if (!s) return { ...d };
      return {
        dayOfWeek: s.dayOfWeek,
        isActive: s.isActive,
        startTime: normalizeTimeString(s.startTime),
        lunchStart: normalizeTimeString(s.lunchStart),
        lunchEnd: normalizeTimeString(s.lunchEnd),
        endTime: normalizeTimeString(s.endTime),
      };
    });
    const tz =
      stored.length > 0
        ? String(stored[0].timezone ?? DEFAULT_TZ).trim() || DEFAULT_TZ
        : DEFAULT_TZ;

    return {
      timezone: tz,
      offlineAutoReplyEnabled: settings.offlineAutoReplyEnabled === true,
      offlineMessage:
        settings.offlineMessage?.trim() ||
        'Olá! No momento estamos em horário de descanso. Responderemos sua mensagem o mais breve possível.',
      hours,
    };
  }

  async saveFullConfig(body: BusinessHoursPayloadDto): Promise<BusinessHoursPayloadDto> {
    const tz = String(body?.timezone ?? DEFAULT_TZ).trim() || DEFAULT_TZ;
    const hoursIn = Array.isArray(body?.hours) ? body.hours : [];
    if (hoursIn.length !== 7) {
      throw new Error('Envie exatamente 7 dias (0–6).');
    }

    const seen = new Set<number>();
    for (const h of hoursIn) {
      const d = Number(h.dayOfWeek);
      if (!Number.isInteger(d) || d < 0 || d > 6) {
        throw new Error('dayOfWeek deve ser inteiro 0–6.');
      }
      if (seen.has(d)) throw new Error(`Dia duplicado: ${d}`);
      seen.add(d);
    }
    if (seen.size !== 7) throw new Error('Informe todos os dias da semana 0–6.');

    await this.businessHourRepository.delete({});

    const rows = hoursIn
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
      .map((h) =>
        this.businessHourRepository.create({
          dayOfWeek: h.dayOfWeek,
          isActive: Boolean(h.isActive),
          startTime: normalizeTimeString(h.startTime),
          lunchStart: normalizeTimeString(h.lunchStart),
          lunchEnd: normalizeTimeString(h.lunchEnd),
          endTime: normalizeTimeString(h.endTime),
          timezone: tz,
        }),
      );
    await this.businessHourRepository.save(rows);

    const settings = await this.getOrCreateCrmSettings();
    if (typeof body.offlineAutoReplyEnabled === 'boolean') {
      settings.offlineAutoReplyEnabled = body.offlineAutoReplyEnabled;
    }
    if (typeof body.offlineMessage === 'string') {
      settings.offlineMessage = body.offlineMessage.trim() || null;
    }
    await this.crmSettingsRepository.save(settings);

    return this.getFullConfig();
  }
}
