import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';
import { Contact } from './contact.entity';
import { DEFAULT_PHASE_KEY } from '../panel-phases.constants';

@Entity('panel_item')
export class PanelItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 500 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'timestamp', nullable: true, name: 'due_date' })
  dueDate: Date | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assignee_id' })
  assignee: User | null;

  @ManyToOne(() => Contact, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'contact_id' })
  contact: Contact;

  @Column({ type: 'float', default: 0 })
  value: number;

  @Column({ type: 'jsonb', nullable: true, default: '[]' })
  tags: { text: string; color: string }[];

  /** Nome do funil / painel (ex.: Funil Comercial, Minhas Tarefas). */
  @Column({ type: 'varchar', length: 200, name: 'panel_id' })
  panelId: string;

  /** Fase atual no funil (slug: base_zero, apresentacao_agendada, …). */
  @Column({ type: 'varchar', length: 64, name: 'phase_key', default: DEFAULT_PHASE_KEY })
  phaseKey: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
