import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';
import { PanelItem } from './panel-item.entity';

@Entity('panel_item_note')
export class PanelItemNote {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => PanelItem, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'panel_item_id' })
  panelItem: PanelItem;

  @Column({ type: 'text' })
  body: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'author_id' })
  author: User | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
