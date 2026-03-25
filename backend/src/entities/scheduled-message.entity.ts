import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
  RelationId,
} from 'typeorm';
import { Contact } from './contact.entity';

export type ScheduledMessageStatus = 'pending' | 'sent' | 'cancelled' | 'error';

@Entity('scheduled_messages')
/** Índice na FK: usar a relação `contact` (coluna física continua `contactId`). */
@Index(['contact', 'status'])
export class ScheduledMessage {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Contact, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'contactId' })
  contact: Contact;

  @RelationId((m: ScheduledMessage) => m.contact)
  contactId: number;

  @Column({ default: 'pending' })
  status: ScheduledMessageStatus;

  @Column({ type: 'timestamp' })
  scheduledAt: Date;

  @Column()
  targetType: 'template' | 'chatbot';

  @Column()
  targetId: number;

  /** Snapshot opcional (canal, equipe, hidden_chat, etc.) */
  @Column({ type: 'json', nullable: true })
  metadata?: Record<string, unknown>;

  /** Último erro ao enviar (status = error). */
  @Column({ type: 'text', nullable: true, name: 'error_message' })
  errorMessage?: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
