import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  JoinColumn,
} from 'typeorm';
import { Conversation } from './conversation.entity';
import { Contact } from './contact.entity';
import { User } from './user.entity';

/**
 * Registro de atendimento vinculado a uma conversa (protocolo único).
 * Status: pending_accept | open | closed
 */
@Entity()
export class Attendance {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  protocol: string;

  @ManyToOne(() => Conversation, { onDelete: 'CASCADE' })
  @JoinColumn()
  conversation: Conversation;

  @ManyToOne(() => Contact, { onDelete: 'CASCADE' })
  @JoinColumn()
  contact: Contact;

  @Column({ default: 'main' })
  instanceId: string;

  /** pending_accept | open | closed */
  @Column({ default: 'open' })
  status: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  agent: User | null;

  /** Postgres não aceita `datetime`; use `timestamp` (ok também no SQLite via TypeORM). */
  @Column({ type: 'timestamp', nullable: true })
  acceptedAt: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  closedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;
}
