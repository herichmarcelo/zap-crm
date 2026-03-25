import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Horário de expediente (um registro por dia da semana).
 * day_of_week: 0 = domingo … 6 = sábado (Date.getDay).
 */
@Entity('business_hours')
@Unique(['dayOfWeek'])
export class BusinessHour {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'day_of_week', type: 'int' })
  dayOfWeek: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  /** Formato HH:MM:SS ou HH:MM */
  @Column({ name: 'start_time', type: 'varchar', length: 12 })
  startTime: string;

  @Column({ name: 'lunch_start', type: 'varchar', length: 12 })
  lunchStart: string;

  @Column({ name: 'lunch_end', type: 'varchar', length: 12 })
  lunchEnd: string;

  @Column({ name: 'end_time', type: 'varchar', length: 12 })
  endTime: string;

  /** IANA, ex.: America/Sao_Paulo (replicado em cada linha para o TypeORM/sync simples) */
  @Column({ type: 'varchar', length: 80, default: 'America/Sao_Paulo' })
  timezone: string;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
