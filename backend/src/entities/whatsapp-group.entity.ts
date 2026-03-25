import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

/**
 * Metadados de grupo WhatsApp (JID @g.us), alinhado ao que o Whatsmeow expõe em GetGroupInfo.
 * Uma linha por (instância CRM + JID do grupo).
 */
@Entity('whatsapp_groups')
@Index(['instanceId', 'jid'], { unique: true })
export class WhatsappGroup {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  instanceId: string;

  /** JID completo em minúsculas, ex.: 120363...@g.us */
  @Column()
  jid: string;

  @Column({ default: '' })
  name: string;

  @Column({ type: 'text', nullable: true })
  avatarUrl?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  ownerJid?: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
