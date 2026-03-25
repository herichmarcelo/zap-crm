import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  JoinColumn,
} from 'typeorm';
import { Conversation } from './conversation.entity';

/** Resposta a pesquisa CSAT (list message nativa WhatsApp). */
@Entity()
export class CsatRating {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Conversation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'conversationId' })
  conversation: Conversation;

  /** Nota de 1 a 5 (rowId csat_X). */
  @Column({ type: 'int' })
  score: number;

  @CreateDateColumn()
  createdAt: Date;
}
