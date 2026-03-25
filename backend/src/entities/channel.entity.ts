import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Team } from './team.entity';
import { WhatsAppInstance } from './whatsapp-instance.entity';

/**
 * Canais omnichannel (WhatsApp via instância existente ou Telegram Bot).
 * Migração SQL: backend/migrations/003_channels_telegram.sql
 */
@Entity('channels')
export class Channel {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  name: string | null;

  /** whatsapp | telegram */
  @Column({ name: 'channel_type', type: 'varchar', length: 32, default: 'whatsapp' })
  channelType: 'whatsapp' | 'telegram';

  @Column({ name: 'telegram_token', type: 'varchar', length: 512, nullable: true })
  telegramToken: string | null;

  @Column({ name: 'bot_username', type: 'varchar', length: 255, nullable: true })
  botUsername: string | null;

  @ManyToOne(() => Team, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'team_id' })
  team: Team | null;

  @ManyToOne(() => WhatsAppInstance, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'whatsapp_instance_id' })
  whatsappInstance: WhatsAppInstance | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
