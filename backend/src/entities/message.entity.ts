import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, CreateDateColumn } from 'typeorm';
import { Conversation } from './conversation.entity';

@Entity()
export class Message {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Conversation)
  conversation: Conversation;

  // WhatsApp message id (stanza key id) used to attach reactions/replies reliably.
  // Nullable because legacy messages (before this field existed) may not have it.
  @Column({ nullable: true })
  externalId?: string;

  @Column({ type: 'text' })
  body: string;

  @Column({ default: false })
  fromMe: boolean;

  @Column({ nullable: true })
  type: string; // text, image, file

  /** URL pública do arquivo (ex.: áudio PTT no MinIO) para o CRM renderizar &lt;audio&gt;. */
  @Column({ type: 'text', nullable: true })
  mediaUrl?: string | null;

  @Column({ nullable: true })
  aiIntent: string;

  @Column({ type: 'text', nullable: true })
  aiSuggestion: string;

  @Column({ nullable: true })
  aiPriority: string;

  /** Em grupos (@g.us): JID de quem enviou (ex.: 5511...@s.whatsapp.net). */
  @Column({ type: 'text', nullable: true })
  participantJid?: string | null;

  /** Nome público do participante no momento da mensagem (pushName). */
  @Column({ type: 'text', nullable: true })
  participantPushName?: string | null;

  /**
   * Metadados do remetente quando a mensagem sai do CRM (atendente / bot).
   * JSON: { sender_name, sender_role, source, origin_type: "human"|"bot" }
   */
  @Column({ type: 'text', nullable: true })
  senderMetadataJson?: string | null;

  @Column({ default: false })
  isInternalNote: boolean;

  /** Mensagem de linha do tempo (ex.: abertura de protocolo), renderização centralizada na UI. */
  @Column({ default: false })
  isSystemEvent: boolean;

  @Column({ type: 'text', nullable: true })
  noteMediaType?: string | null;

  @Column({ type: 'text', nullable: true })
  noteMediaUrl?: string | null;

  @CreateDateColumn()
  timestamp: Date;
}
