import { Entity, PrimaryGeneratedColumn, Column, UpdateDateColumn } from 'typeorm';

/** Configurações globais do CRM (singleton id=1). */
@Entity()
export class CrmSettings {
  @PrimaryGeneratedColumn()
  id: number;

  /**
   * "Porta de Boteco": novos atendimentos ficam em fila até o consultor aceitar
   * (conversa só aparece em "Atribuídas" após aceite).
   */
  @Column({ default: false })
  protocolGateEnabled: boolean;

  /** Envia mensagem automática de boas-vindas com o número do protocolo. */
  @Column({ default: true })
  protocolWelcomeMessageEnabled: boolean;

  /** Resposta automática quando fora do horário (HelenaCRM / NeoZap). */
  @Column({ name: 'offline_auto_reply_enabled', default: false })
  offlineAutoReplyEnabled: boolean;

  @Column({ name: 'offline_message', type: 'text', nullable: true })
  offlineMessage: string | null;

  /** Liga/desliga o uso global do canal Telegram (bot) no CRM. */
  @Column({ name: 'telegram_integration_enabled', default: false })
  telegramIntegrationEnabled: boolean;

  /** Shopee Open Platform — Partner ID (salvo pela tela de integração). */
  @Column({ name: 'shopee_partner_id', type: 'int', nullable: true })
  shopeePartnerId: number | null;

  /** Shopee Open Platform — Partner Key (secreto). */
  @Column({ name: 'shopee_partner_key', type: 'text', nullable: true })
  shopeePartnerKey: string | null;

  @UpdateDateColumn()
  updatedAt: Date;
}
