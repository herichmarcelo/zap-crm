import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Chatbot } from './chatbot.entity';
import { Conversation } from './conversation.entity';

@Entity()
export class ChatbotSession {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Chatbot)
  chatbot: Chatbot;

  @ManyToOne(() => Conversation)
  conversation: Conversation;

  @Column({ type: 'text', nullable: true })
  currentNodeId?: string | null;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'text', nullable: true })
  lastInboundText?: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
