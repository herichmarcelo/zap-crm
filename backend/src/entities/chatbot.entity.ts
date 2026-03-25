import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Team } from './team.entity';

@Entity()
export class Chatbot {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ type: 'text', nullable: true })
  description?: string | null;

  @Column({ default: 'whatsapp' })
  channelType: string;

  @Column({ default: 'atendimento' })
  mode: string;

  @Column({ default: true })
  active: boolean;

  @Column({ default: false })
  archived: boolean;

  @ManyToOne(() => Team, { nullable: true })
  team?: Team | null;

  @Column('text', { array: true, nullable: true, default: '{}' })
  instanceIds?: string[];

  @Column('int', { array: true, nullable: true, default: '{}' })
  agentIds?: number[];

  @Column({ type: 'text', nullable: true })
  flowJson?: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
