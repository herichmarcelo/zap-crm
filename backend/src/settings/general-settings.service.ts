import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CompanySettings,
  type CompanyTheme,
  type CompanyTimeFormat,
} from '../entities/company-settings.entity';

export type GeneralSettingsDto = {
  timeFormat: CompanyTimeFormat;
  timezone: string;
  theme: CompanyTheme;
  language: string;
};

const VALID_TIME: CompanyTimeFormat[] = ['12h', '24h'];
const VALID_THEME: CompanyTheme[] = ['light', 'dark', 'system'];

@Injectable()
export class GeneralSettingsService {
  constructor(
    @InjectRepository(CompanySettings)
    private readonly repo: Repository<CompanySettings>,
  ) {}

  private async getOrCreate(): Promise<CompanySettings> {
    const rows = await this.repo.find({ take: 1 });
    if (rows.length) return rows[0];
    const row = this.repo.create({
      timeFormat: '24h',
      timezone: 'America/Sao_Paulo',
      theme: 'system',
      language: 'pt-BR',
    });
    return this.repo.save(row);
  }

  async getGeneral(): Promise<GeneralSettingsDto> {
    const row = await this.getOrCreate();
    return {
      timeFormat: row.timeFormat,
      timezone: row.timezone,
      theme: row.theme,
      language: row.language,
    };
  }

  async putGeneral(patch: Partial<GeneralSettingsDto>): Promise<GeneralSettingsDto> {
    const row = await this.getOrCreate();

    if (patch.timeFormat !== undefined) {
      if (!VALID_TIME.includes(patch.timeFormat)) {
        throw new BadRequestException('timeFormat deve ser 12h ou 24h');
      }
      row.timeFormat = patch.timeFormat;
    }
    if (patch.timezone !== undefined) {
      const tz = String(patch.timezone ?? '').trim();
      if (!tz) throw new BadRequestException('timezone inválido');
      row.timezone = tz;
    }
    if (patch.theme !== undefined) {
      if (!VALID_THEME.includes(patch.theme)) {
        throw new BadRequestException('theme deve ser light, dark ou system');
      }
      row.theme = patch.theme;
    }
    if (patch.language !== undefined) {
      const lang = String(patch.language ?? '').trim();
      if (!lang) throw new BadRequestException('language inválido');
      row.language = lang;
    }

    await this.repo.save(row);
    return this.getGeneral();
  }
}
