import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { Conversation } from './conversation.entity';

/** Tabela física sempre `contact` (singular) — não usar `contacts`. */
@Entity({ name: 'contact' })
export class Contact {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ nullable: true })
  pushName: string;

  /**
   * URL oficial da foto (ex.: https://pps.whatsapp.net/...?oe=...&oh=... — equivalente a whatsmeow GetProfilePictureInfo, Preview=false).
   * **TEXT**: links da Meta são longos; VARCHAR curto corta o token e o navegador cai no fallback (Dicebear).
   */
  @Column({ name: 'profile_pic_url', type: 'text', nullable: true })
  profilePicUrl?: string;

  /**
   * Foto persistida no MinIO (`contacts/{phone}.jpg`) — URL pública para o CRM (S3_CONNECTOR_PUBLIC_BASE_URL).
   */
  @Column({ name: 'img_url', type: 'text', nullable: true })
  imgUrl?: string | null;

  /** Última vez que a URL da foto foi obtida/atualizada (worker diário + refresh). */
  @Column({ name: 'last_avatar_update', type: 'timestamp', nullable: true })
  lastAvatarUpdate?: Date | null;

  // CRM fields (used by Contacts UI). These may be empty for contacts
  // created via WhatsApp webhook sync.
  @Column({ nullable: true })
  email?: string;

  @Column({ nullable: true })
  instagram?: string;

  @Column({ nullable: true, type: 'text' })
  notesInternal?: string;

  @Column({ type: 'jsonb', nullable: true, default: '[]' })
  tags?: { text: string; color: string }[];

  @OneToMany(() => Conversation, (conversation) => conversation.contact)
  conversations: Conversation[];

  @Column({ unique: true })
  phone: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
