import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { Contact } from './contact.entity';
import { Message } from './message.entity';
import { User } from './user.entity';
import { Team } from './team.entity';

@Entity()
export class Conversation {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ default: 'active' })
  status: string; // active, archived, closed

  // Kanban columns ids used by the frontend:
  // new | in_progress | waiting | finished
  @Column({ default: 'new' })
  kanbanStatus: string;

  @Column({ default: 'main' })
  instanceId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  /**
   * Campo persistente para ordenação dinâmica (última interação).
   * Atualiza a cada mensagem enviada/recebida.
   */
  @Column({ type: 'timestamp', nullable: true, name: 'last_interaction' })
  lastInteraction: Date | null;

  /**
   * Última interação visualizada (quando o usuário abre o chat).
   * Usado apenas para o badge de "novas mensagens".
   */
  @Column({ type: 'timestamp', nullable: true, name: 'last_read_interaction' })
  lastReadInteraction: Date | null;

  @ManyToOne(() => Contact, (contact) => contact.conversations)
  contact: Contact;

  @OneToMany(() => Message, (message) => message.conversation)
  messages: Message[];

  @ManyToOne(() => User, (user) => user.conversations, { nullable: true })
  agent: User;

  @ManyToOne(() => Team, { nullable: true })
  team: Team;

  /** Protocolo do atendimento ativo (denormalizado para listagem rápida). */
  @Column({ type: 'text', nullable: true })
  protocolNumber: string | null;

  /**
   * Quando `protocolGateEnabled` no CRM: true até um consultor aceitar o atendimento.
   */
  @Column({ default: false })
  awaitingAgentAccept: boolean;

  /** Preenchido quando status = closed/archived (exibir data no modo leitura). */
  @Column({ type: 'timestamp', nullable: true, name: 'closed_at' })
  closedAt: Date | null;
}
