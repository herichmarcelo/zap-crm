import { Entity, PrimaryGeneratedColumn, Column, UpdateDateColumn } from 'typeorm';

export type CompanyTimeFormat = '12h' | '24h';
export type CompanyTheme = 'light' | 'dark' | 'system';

/** Preferências regionais e aparência (singleton id=1). */
@Entity('company_settings')
export class CompanySettings {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'time_format', type: 'varchar', length: 8, default: '24h' })
  timeFormat: CompanyTimeFormat;

  @Column({ name: 'timezone', type: 'varchar', length: 64, default: 'America/Sao_Paulo' })
  timezone: string;

  @Column({ name: 'theme', type: 'varchar', length: 16, default: 'system' })
  theme: CompanyTheme;

  @Column({ name: 'language', type: 'varchar', length: 16, default: 'pt-BR' })
  language: string;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
