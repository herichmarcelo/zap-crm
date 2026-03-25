import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Modelos de mensagem / resposta rápida (persistência Postgres/SQLite via TypeORM).
 */
@Entity('message_templates')
export class MessageTemplate {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ type: 'text' })
  content: string;

  /** Mapeamento placeholder → tipo (ex.: NOME → texto) */
  @Column({ type: 'json', default: {} })
  parameters: Record<string, string>;

  /** Equipes com acesso: [{ id, name }] */
  @Column({ type: 'json', default: [] })
  teams: Array<{ id: number; name: string }>;

  /** text | image | video (alinha a "Só texto", Foto, Vídeo na UI) */
  @Column({ default: 'text' })
  mediaType: string;

  @Column({ default: 'whatsapp' })
  channelType: string;

  /** atendimento | resposta_rapida | campanha | ... */
  @Column({ default: 'atendimento' })
  templateType: string;

  @Column({ type: 'json', default: [] })
  buttons: unknown[];

  @Column({ default: false })
  archived: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
