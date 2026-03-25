import {
  Injectable,
  Inject,
  forwardRef,
  BadRequestException,
  BadGatewayException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository, LessThanOrEqual, QueryFailedError } from 'typeorm';
import { join } from 'path';
import { existsSync } from 'fs';
import { mkdir, writeFile } from 'fs/promises';
import { Contact } from './entities/contact.entity';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { User } from './entities/user.entity';
import { Team } from './entities/team.entity';
import { WhatsAppInstance } from './entities/whatsapp-instance.entity';
import { Chatbot } from './entities/chatbot.entity';
import { ChatbotSession } from './entities/chatbot-session.entity';
import { CsatConfig } from './entities/csat-config.entity';
import { CsatRating } from './entities/csat-rating.entity';
import { WhatsappGroup } from './entities/whatsapp-group.entity';
import { Attendance } from './entities/attendance.entity';
import { CrmSettings } from './entities/crm-settings.entity';
import { MessageTemplate } from './entities/message-template.entity';
import { ScheduledMessage } from './entities/scheduled-message.entity';
import { PanelItem } from './entities/panel-item.entity';
import { AIService } from './ai.service';
import { ChatGateway } from './chat.gateway';
import {
  contactPhoneFromRemoteJid,
  isPpsWhatsAppProfilePicUrl,
  normalizePhoneDigitsForWhatsApp,
  pickProfilePicUrl,
  remoteJidFromStoredPhone,
  whatsappSendNumberFromStoredPhone,
} from './whatsapp-jid.util';
import type { MessageSenderMetadata } from './message-sender-metadata';
import { serializeSenderMetadata } from './message-sender-metadata';
import { replaceMessageTemplatePlaceholders } from './message-template-variables';
import { AvatarStorageService } from './avatar-storage.service';
import { normalizePixKeyTypeForNative } from './pix-native-payment.payload';
import type { Express } from 'express';
import { Client } from 'pg';

function isUniqueConstraintError(err: unknown): boolean {
  if (!(err instanceof QueryFailedError)) return false;
  const driver = (err as QueryFailedError & { driverError?: { code?: string; errno?: number; number?: number } })
    .driverError;
  const code = driver?.code;
  if (code === '23505') return true;
  if (String(code).includes('SQLITE_CONSTRAINT')) return true;
  const errno = driver?.errno;
  if (errno === 19) return true;
  const n = driver?.number;
  if (n === 2627 || n === 2601) return true;
  const msg = String((err as Error).message || '').toLowerCase();
  return (
    msg.includes('unique constraint') ||
    msg.includes('duplicate key') ||
    msg.includes('duplicate entry') ||
    msg.includes('already exists')
  );
}

function contactDisplayNameIsPlaceholder(name: string | undefined | null, phone: string): boolean {
  const n = String(name ?? '').trim();
  const p = String(phone ?? '').trim();
  if (!n) return true;
  const digits = p.replace(/\D/g, '');
  if (!digits) return false;
  if (n === p) return true;
  const nameDigits = n.replace(/\D/g, '');
  if (nameDigits === digits) return true;
  return false;
}

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(Contact) private readonly contactRepository: Repository<Contact>,
    @InjectRepository(Conversation) private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(Message) private readonly messageRepository: Repository<Message>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(Team) private readonly teamRepository: Repository<Team>,
    @InjectRepository(WhatsAppInstance) private readonly instanceRepository: Repository<WhatsAppInstance>,
    @InjectRepository(Chatbot) private readonly chatbotRepository: Repository<Chatbot>,
    @InjectRepository(ChatbotSession) private readonly chatbotSessionRepository: Repository<ChatbotSession>,
    @InjectRepository(CsatConfig) private readonly csatConfigRepository: Repository<CsatConfig>,
    @InjectRepository(CsatRating) private readonly csatRatingRepository: Repository<CsatRating>,
    @InjectRepository(WhatsappGroup) private readonly whatsappGroupRepository: Repository<WhatsappGroup>,
    @InjectRepository(Attendance) private readonly attendanceRepository: Repository<Attendance>,
    @InjectRepository(CrmSettings) private readonly crmSettingsRepository: Repository<CrmSettings>,
    @InjectRepository(MessageTemplate) private readonly messageTemplateRepository: Repository<MessageTemplate>,
    @InjectRepository(ScheduledMessage) private readonly scheduledMessageRepository: Repository<ScheduledMessage>,
    private readonly aiService: AIService,
    @Inject(forwardRef(() => ChatGateway)) private readonly chatGateway: ChatGateway,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
    private readonly avatarStorage: AvatarStorageService,
  ) {}

  private getWhatsMiauBaseUrl(): string {
    return this.configService.get<string>('WHATS_MIAU_BASE_URL') || 'http://172.18.0.4:8081';
  }

  private getWhatsMiauApiKey(override?: string): string | undefined {
    return (override && override.trim()) || this.configService.get<string>('WHATS_MIAU_API_KEY') || '7ee01a76br';
  }

  private getWhatsMiauHeaders(overrideApiKey?: string): Record<string, string> {
    const apiKey = this.getWhatsMiauApiKey(overrideApiKey);
    return { 'apikey': apiKey || '', 'Content-Type': 'application/json' };
  }

  private getCrmWebhookUrl(): string {
    return this.configService.get<string>('CRM_WEBHOOK_URL') || 'http://host.docker.internal:3000/chat/webhook/whatsapp';
  }

  private getWhatsMiauSendPixPath(): string {
    return this.configService.get<string>('WHATS_MIAU_SEND_PIX_PATH') || '/v1/message/sendPix';
  }

  private getWhatsMiauSendWhatsAppAudioPath(): string {
    return (
      this.configService.get<string>('WHATS_MIAU_SEND_WHATSAPP_AUDIO_PATH')?.trim() ||
      '/v1/message/sendWhatsAppAudio'
    );
  }

  /**
   * WhatsMiau v0.3.2 (Swagger): `POST /instance/{instance}/message/buttons`.
   * Opcional: `WHATS_MIAU_MESSAGE_BUTTONS_PATH` com placeholder `{instance}` (ex.: `/v1/instance/{instance}/message/buttons`).
   */
  private buildWhatsMiauMessageButtonsUrl(instanceId: string): string {
    const base = this.getWhatsMiauBaseUrl().replace(/\/+$/, '');
    const raw = this.configService.get<string>('WHATS_MIAU_MESSAGE_BUTTONS_PATH')?.trim();
    const idSeg = encodeURIComponent(String(instanceId || '').trim() || 'main');
    if (raw) {
      const path = raw.replace(/\{instance\}/gi, idSeg).replace(/\/+$/, '');
      return `${base}${path.startsWith('/') ? path : `/${path}`}`;
    }
    return `${base}/v1/instance/${idSeg}/message/buttons`;
  }

  private getWhatsmeowStoreDatabaseName(): string {
    return String(this.configService.get<string>('WHATSMEOW_STORE_DATABASE') ?? '').trim();
  }

  private getCrmDatabaseName(): string {
    return String(this.configService.get<string>('DB_DATABASE') ?? '').trim();
  }

  private phonePrefixForWhatsmeowCleanup(inst: WhatsAppInstance | null | undefined): string | null {
    if (!inst) return null;
    const explicit = String(inst.ownerPhone ?? '')
      .replace(/\D/g, '')
      .trim();
    if (explicit.length >= 10) return explicit;
    const jid = String(inst.ownerJid ?? '').trim();
    if (!jid) return null;
    const userPart = jid.split('@')[0] ?? '';
    const phonePart = userPart.split(':')[0] ?? '';
    const digits = phonePart.replace(/\D/g, '');
    return digits.length >= 10 ? digits : null;
  }

  private async deepCleanWhatsmeowStoreTables(phonePrefix: string): Promise<void> {
    const pattern = `${phonePrefix}%`;
    const runOnQueryFn = async (run: (sql: string, params: string[]) => Promise<unknown>) => {
      await run(`DELETE FROM whatsmeow_device WHERE jid LIKE $1`, [pattern]);
    };

    const storeDb = this.getWhatsmeowStoreDatabaseName();
    const crmDb = this.getCrmDatabaseName();

    if (storeDb && storeDb !== crmDb) {
      const client = new Client({
        host: this.configService.get<string>('DB_HOST') || 'localhost',
        port: parseInt(String(this.configService.get<string>('DB_PORT') ?? '5432'), 10) || 5432,
        user: this.configService.get<string>('DB_USERNAME'),
        password: this.configService.get<string>('DB_PASSWORD'),
        database: storeDb,
      });
      await client.connect();
      try {
        await client.query('BEGIN');
        await runOnQueryFn((sql, params) => client.query(sql, params));
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw e;
      } finally {
        await client.end().catch(() => undefined);
      }
      return;
    }

    await this.dataSource.transaction(async (em) => {
      await runOnQueryFn((sql, params) => em.query(sql, params));
    });
  }

  private async tryDeepCleanWhatsmeowStoreForInstanceRow(inst: WhatsAppInstance | null | undefined): Promise<void> {
    if (!inst) return;
    const prefix = this.phonePrefixForWhatsmeowCleanup(inst);
    if (!prefix) {
      console.warn(
        '[WhatsmeowStoreCleanup] Instância no CRM sem ownerJid/ownerPhone (≥10 dígitos); pulando limpeza do store whatsmeow.',
        { instanceId: inst.instanceId },
      );
      return;
    }
    try {
      await this.deepCleanWhatsmeowStoreTables(prefix);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const missing =
        /relation\s+"?whatsmeow_/i.test(msg) ||
        /does not exist/i.test(msg) ||
        /42P01/i.test(msg);
      if (missing) {
        console.warn(
          '[WhatsmeowStoreCleanup] Tabelas whatsmeow_* não encontradas neste banco. ' +
            'Defina WHATSMEOW_STORE_DATABASE com o nome do Postgres usado pelo WhatsMiau.',
        );
      } else {
        console.warn('[WhatsmeowStoreCleanup] Falhou (instância CRM ainda será removida):', msg);
      }
    }
  }

  private parseWhatsMiauExternalIdFromResponseText(upstreamText: string): string | undefined {
    if (!upstreamText?.trim()) return undefined;
    let upstream: Record<string, unknown> | null = null;
    try {
      upstream = JSON.parse(upstreamText) as Record<string, unknown>;
    } catch {
      return undefined;
    }
    const u = upstream as Record<string, unknown>;
    const key = u?.key as Record<string, unknown> | undefined;
    const messageKey = u?.messageKey as Record<string, unknown> | undefined;
    const msg = u?.message as Record<string, unknown> | undefined;
    const msgKey = msg?.key as Record<string, unknown> | undefined;
    const data = u?.data as Record<string, unknown> | undefined;
    const dataKey = data?.key as Record<string, unknown> | undefined;

    const externalId =
      key?.stanzaId ??
      key?.id ??
      messageKey?.stanzaId ??
      messageKey?.id ??
      msgKey?.stanzaId ??
      msgKey?.id ??
      dataKey?.stanzaId ??
      dataKey?.id ??
      u?.stanzaId ??
      u?.id ??
      u?.messageId;

    if (externalId == null) return undefined;
    const s = String(externalId).trim();
    return s || undefined;
  }

  async sendOutboundVoiceMessage(
    conversationId: number,
    file: Express.Multer.File,
    opts: {
      quotedStanzaId?: string;
      quotedPreview?: string;
      senderMetadata?: MessageSenderMetadata;
    },
  ): Promise<Message> {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Arquivo de áudio vazio');
    }

    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId },
      relations: ['contact'],
    });
    if (!conversation?.contact) throw new NotFoundException('Conversation not found');

    this.assertAgentOutboundAllowed(conversationId, conversation);

    const publicUrl = await this.avatarStorage.uploadAudioBuffer(
      file.buffer,
      file.mimetype || 'application/octet-stream',
    );
    if (!publicUrl) {
      throw new BadRequestException(
        'Não foi possível enviar o áudio ao armazenamento (MinIO). Verifique S3_ENDPOINT, credenciais e bucket.',
      );
    }

    const instanceId = conversation.instanceId || 'main';
    const storedPhone = conversation.contact.phone;
    const cc =
      this.configService.get<string>('WHATSAPP_DEFAULT_COUNTRY_DIGITS')?.trim() || '55';
    const normalizedPhone = normalizePhoneDigitsForWhatsApp(storedPhone, cc);
    const sendNumber = whatsappSendNumberFromStoredPhone(normalizedPhone);
    const to = remoteJidFromStoredPhone(normalizedPhone);

    const quotedStanzaId = String(opts.quotedStanzaId ?? '').trim();
    const quotedForMiau = quotedStanzaId
      ? { stanzaId: quotedStanzaId, preview: String(opts.quotedPreview ?? '').trim() }
      : undefined;

    const path = this.getWhatsMiauSendWhatsAppAudioPath().replace(/\/+$/, '');
    const base = this.getWhatsMiauBaseUrl().replace(/\/+$/, '');
    const url = `${base}${path.startsWith('/') ? path : '/' + path}/${instanceId}`;

    const payload: Record<string, unknown> = {
      number: sendNumber,
      audio: publicUrl,
      to,
      encoding: true,
    };

    const meta = opts.senderMetadata;
    if (meta && serializeSenderMetadata(meta)) {
      payload.metadata = {
        sender_name: meta.sender_name,
        sender_role: meta.sender_role,
        source: meta.source,
        origin_type: meta.origin_type,
      };
    }

    if (quotedForMiau?.stanzaId) {
      payload.quoted = {
        key: {
          id: quotedForMiau.stanzaId,
          stanzaId: quotedForMiau.stanzaId,
        },
        message: {
          conversation: String(quotedForMiau.preview ?? '').slice(0, 4096),
        },
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.getWhatsMiauHeaders(),
      },
      body: JSON.stringify(payload),
    });

    const upstreamText = await res.text().catch(() => '');
    const externalId = this.parseWhatsMiauExternalIdFromResponseText(upstreamText);

    if (!res.ok) {
      throw new BadGatewayException(
        upstreamText?.trim() || `WhatsMiau sendWhatsAppAudio falhou (${res.status})`,
      );
    }

    const bodyText = 'Mídia enviada (áudio)';
    return this.createMessage(
      conversationId,
      bodyText,
      true,
      undefined,
      externalId,
      undefined,
      meta,
      { type: 'audio', mediaUrl: publicUrl },
    );
  }

  private touchContactAvatarSynced(contact: Contact): void {
    contact.lastAvatarUpdate = new Date();
  }

  private getClienteAvatarDir(): string {
    return join(process.cwd(), '..', 'frontend', 'public', 'cliente');
  }

  private profilePicFileDigits(phone: string): string {
    return String(phone || '').replace(/\D/g, '');
  }

  private hasClienteAvatarOnDisk(phone: string): boolean {
    const digits = this.profilePicFileDigits(phone);
    if (!digits) return false;
    return existsSync(join(this.getClienteAvatarDir(), `${digits}.jpg`));
  }

  private isPermanentAvatarStorage(picBase: string, phone: string): boolean {
    const b = String(picBase ?? '').trim();
    if (!b) return false;
    if (b.startsWith('/cliente/') && this.hasClienteAvatarOnDisk(phone)) return true;
    if (/\/avatares\/[^/]+\.jpe?g$/i.test(b)) return true;
    return false;
  }

  /**
   * WhatsMiau v0.3.2 sem GET profilePic: não chamar o conector para URL da foto.
   * A URL vem do webhook (`pickProfilePicUrl` em `pps.whatsapp.net`).
   */
  private async resolveRemoteProfileImageUrl(
    _instanceId: string,
    _storedPhone: string,
  ): Promise<string | undefined> {
    return undefined;
  }

  private async downloadAndSaveProfilePic(remoteImageUrl: string, storedPhone: string): Promise<string | undefined> {
    const digits = this.profilePicFileDigits(storedPhone);
    if (!digits) return undefined;

    try {
      const response = await fetch(remoteImageUrl, { signal: AbortSignal.timeout(15_000) });
      if (!response.ok) return undefined;

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (buffer.length < 32) return undefined;

      if (this.avatarStorage.isEnabled()) {
        const publicUrl = await this.avatarStorage.uploadAvatarBuffer(digits, buffer);
        if (publicUrl) return publicUrl;
      }

      const avatarDir = this.getClienteAvatarDir();
      if (!existsSync(avatarDir)) {
        await mkdir(avatarDir, { recursive: true });
      }

      const fileName = `${digits}.jpg`;
      const filePath = join(avatarDir, fileName);
      await writeFile(filePath, buffer);

      return `/cliente/${fileName}`;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error(`[DownloadAvatar] Erro ao baixar foto (${digits}):`, msg);
      return undefined;
    }
  }

  async tryEnrichContactProfilePic(instanceId: string, phone: string): Promise<void> {
    await this.fetchAndSaveContactAvatar(phone, instanceId);
  }

  async fetchAndSaveContactAvatar(
    phone: string,
    instanceId: string,
    opts?: { force?: boolean; profilePicUrlHint?: string | null },
  ): Promise<string | null> {
    try {
      if (!instanceId || !phone || phone.includes('@g.us') || phone.includes('@newsletter')) {
        return null;
      }

      const contact = await this.contactRepository.findOne({ where: { phone } });
      if (!contact) return null;

      const picBase = String(contact.profilePicUrl ?? '').trim().split('?')[0];
      if (!opts?.force && this.isPermanentAvatarStorage(picBase, phone)) {
        return contact.profilePicUrl ?? null;
      }

      const hint = String(opts?.profilePicUrlHint ?? '').trim();
      let remoteUrl: string | undefined;
      if (hint && isPpsWhatsAppProfilePicUrl(hint)) {
        remoteUrl = hint;
      }
      if (!remoteUrl) {
        remoteUrl = await this.resolveRemoteProfileImageUrl(instanceId, phone);
      }
      if (!remoteUrl && contact.profilePicUrl && isPpsWhatsAppProfilePicUrl(contact.profilePicUrl)) {
        remoteUrl = String(contact.profilePicUrl).trim();
      }

      if (!remoteUrl) return null;

      const persistedUrl = await this.downloadAndSaveProfilePic(remoteUrl, phone);
      if (!persistedUrl) return null;

      contact.profilePicUrl = persistedUrl;
      this.touchContactAvatarSynced(contact);
      await this.contactRepository.save(contact);

      this.chatGateway.emitContactUpdated({
        contactId: contact.id,
        profilePicUrl: contact.profilePicUrl,
        name: contact.name,
      });

      return persistedUrl;
    } catch (e) {
      console.error(`[fetchAndSaveContactAvatar] ${phone}:`, e instanceof Error ? e.message : e);
      return null;
    }
  }

  async refreshContactProfilePic(contactId: number, instanceId?: string): Promise<Contact | null> {
    const contact = await this.contactRepository.findOne({ where: { id: contactId } });
    if (!contact) return null;
    if (contact.phone.includes('@g.us') || contact.phone.includes('@newsletter')) return contact;
    await this.fetchAndSaveContactAvatar(contact.phone, instanceId || 'main', { force: true });
    return this.contactRepository.findOne({ where: { id: contactId } });
  }

  async enrichContactDisplayNameFromPushName(
    phone: string,
    pushName: string | undefined | null,
  ): Promise<void> {
    const pn = String(pushName ?? '').trim();
    if (!pn || phone.includes('@g.us') || phone.includes('@newsletter')) return;
    const contact = await this.contactRepository.findOne({ where: { phone } });
    if (!contact) return;
    if (!contactDisplayNameIsPlaceholder(contact.name, phone)) return;
    contact.name = pn;
    if (!contact.pushName) contact.pushName = pn;
    await this.contactRepository.save(contact);
    this.chatGateway.emitContactUpdated({
      contactId: contact.id,
      name: contact.name,
      profilePicUrl: contact.profilePicUrl,
    });
  }

  async findAllConversations(instanceId?: string) {
    const where: any = instanceId ? { instanceId } : {};
    const conversations = await this.conversationRepository.find({
      where, relations: ['contact', 'agent', 'team'], order: { lastInteraction: 'DESC' } as any,
    });
    for (const conv of conversations) {
      (conv as any).lastMessage = await this.messageRepository.findOne({
        where: { conversation: { id: conv.id } }, order: { timestamp: 'DESC' },
      });
    }
    return conversations;
  }

  async findOrCreateConversation(contactId: number, instanceId: string = 'main') {
    let conversation = await this.conversationRepository.findOne({
      where: { contact: { id: contactId }, instanceId }, relations: ['contact'],
    });
    if (!conversation) {
      const contact = await this.contactRepository.findOne({ where: { id: contactId } });
      if (!contact) throw new Error('Contact not found');
      conversation = await this.conversationRepository.save(this.conversationRepository.create({
        contact, status: 'active', kanbanStatus: 'new', instanceId, lastInteraction: new Date(),
      }));
      this.chatGateway.emitNewConversation(conversation);
    }
    return conversation;
  }

  async createMessage(conversationId: number, body: string, fromMe: boolean, timestamp?: Date, externalId?: string, participant?: any, senderMetadata?: any, options?: any) {
    const conversation = await this.conversationRepository.findOne({ where: { id: conversationId }, relations: ['contact'] });
    if (!conversation) throw new Error('Conversation not found');

    const rawBody = String(body ?? '');

    const ext =
      externalId !== undefined && externalId !== null && String(externalId).trim() !== ''
        ? String(externalId).trim()
        : undefined;

    if (ext) {
      const existing = await this.messageRepository.findOne({
        where: { conversation: { id: conversationId }, externalId: ext },
      });
      if (existing) return existing;
    }

    let message: Message;
    try {
      message = await this.messageRepository.save(
        this.messageRepository.create({
          conversation,
          body: rawBody,
          fromMe,
          timestamp: timestamp || new Date(),
          externalId: ext,
          participantJid: participant?.participantJid,
          participantPushName: participant?.participantPushName,
          senderMetadataJson: fromMe && senderMetadata ? serializeSenderMetadata(senderMetadata) : null,
          isSystemEvent: !!options?.isSystemEvent,
          type: options?.type,
          mediaUrl:
            options?.mediaUrl != null && String(options.mediaUrl).trim()
              ? String(options.mediaUrl).trim()
              : null,
        }),
      );
    } catch (e) {
      if (ext && isUniqueConstraintError(e)) {
        const dup = await this.messageRepository.findOne({
          where: { conversation: { id: conversationId }, externalId: ext },
        });
        if (dup) return dup;
      }
      throw e;
    }

    if (!fromMe && !options?.isSystemEvent && /[0-9A-Za-z]/.test(rawBody)) {
      const ai = await this.aiService.analyzeMessage(rawBody);
      message.aiIntent = ai.intent; message.aiSuggestion = ai.suggestion; message.aiPriority = ai.priority;
      await this.messageRepository.save(message);
    }

    this.chatGateway.sendMessage(`conv_${conversationId}`, message, conversationId);
    await this.conversationRepository.update(conversationId, { updatedAt: new Date(), lastInteraction: new Date(), ...(!fromMe ? { status: 'active', closedAt: null } : {}) });

    return message;
  }

  async findMessagesByConversation(conversationId: number) {
    return this.messageRepository.find({ where: { conversation: { id: conversationId } }, order: { timestamp: 'ASC' } });
  }

  async findAllContacts() {
    return this.contactRepository.find({ order: { name: 'ASC' } });
  }

  async getContactById(id: number) {
    return this.contactRepository.findOneOrFail({ where: { id } });
  }

  async findOrCreateContact(phone: string, name: string) {
    let contact = await this.contactRepository.findOne({ where: { phone } });
    if (!contact) contact = await this.contactRepository.save(this.contactRepository.create({ phone, name }));
    return contact;
  }

  async createContact(name: string, phone: string, fields?: any) {
    const existing = await this.contactRepository.findOne({ where: { phone } });
    if (existing) {
      Object.assign(existing, { name, pushName: name, ...fields });
      return this.contactRepository.save(existing);
    }
    const created = this.contactRepository.create({ phone, name, pushName: name, ...fields });
    return this.contactRepository.save(created);
  }

  async updateContact(id: number, data: any) {
    const contact = await this.getContactById(id);
    Object.assign(contact, data);
    await this.contactRepository.save(contact);
    this.chatGateway.emitContactUpdated({
      contactId: contact.id,
      name: contact.name,
      profilePicUrl: contact.profilePicUrl,
    });
    return contact;
  }

  async upsertContacts(contacts: any[], instanceId: string = 'main') {
    for (const c of contacts) {
      const phone = contactPhoneFromRemoteJid(String(c.remoteJid || ''));
      if (!phone) continue;
      let contact = await this.contactRepository.findOne({ where: { phone } });
      const pic = pickProfilePicUrl(c);
      if (contact) {
        if (c.pushName) contact.pushName = c.pushName;
        if (pic) {
          contact.profilePicUrl = pic;
          this.touchContactAvatarSynced(contact);
        }
        await this.contactRepository.save(contact);
      } else {
        await this.contactRepository.save(
          this.contactRepository.create({
            phone,
            name: c.pushName || phone,
            pushName: c.pushName,
            profilePicUrl: pic,
          }),
        );
      }

    }
  }

  async syncStaleContactAvatars(opts: {
    batchSize: number;
    maxAgeHours: number;
  }): Promise<{ processed: number; updated: number; failed: number }> {
    const batchSize = Math.min(500, Math.max(1, Math.floor(Number(opts?.batchSize) || 80)));
    const maxAgeHours = Math.min(720, Math.max(1, Math.floor(Number(opts?.maxAgeHours) || 24)));
    const cutoff = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000);

    const stale = await this.contactRepository
      .createQueryBuilder('c')
      .where('c.phone NOT LIKE :g', { g: '%@g.us%' })
      .andWhere(
        '(c.last_avatar_update IS NULL OR c.last_avatar_update < :cut OR (c.profile_pic_url IS NOT NULL AND c.profile_pic_url NOT LIKE :localCliente AND c.profile_pic_url NOT LIKE :localLegacy AND c.profile_pic_url NOT LIKE :minioAvatars AND (c.profile_pic_url LIKE :h1 OR c.profile_pic_url LIKE :h2)))',
        {
          cut: cutoff,
          h1: 'http://%',
          h2: 'https://%',
          localCliente: '%/cliente/%',
          localLegacy: '%/uploads/avatars/%',
          minioAvatars: '%/avatares/%',
        },
      )
      .orderBy('c.last_avatar_update', 'ASC')
      .addOrderBy('c.id', 'ASC')
      .take(batchSize)
      .getMany();

    let processed = 0;
    let updated = 0;
    let failed = 0;

    for (const row of stale) {
      processed++;
      const beforeUrl = row.profilePicUrl;
      const beforeTs = row.lastAvatarUpdate?.getTime?.() ?? null;
      try {
        const conv = await this.conversationRepository.findOne({
          where: { contact: { id: row.id } },
          order: { lastInteraction: 'DESC' as const },
        });
        const instanceId = conv?.instanceId || 'main';
        await this.fetchAndSaveContactAvatar(row.phone, instanceId, { force: true });
        const after = await this.contactRepository.findOne({ where: { id: row.id } });
        if (!after) continue;
        const urlChanged = after.profilePicUrl !== beforeUrl;
        const tsChanged = (after.lastAvatarUpdate?.getTime?.() ?? null) !== beforeTs;
        if (urlChanged || tsChanged) updated++;
      } catch {
        failed++;
      }
    }

    return { processed, updated, failed };
  }

  private normalizeRemoteInstanceRow(row: Record<string, unknown>): {
    instanceId: string;
    instanceName: string;
    status?: string;
    ownerJid?: string;
    existsInRemote: boolean;
  } | null {
    if (!row || typeof row !== 'object') return null;
    const inst = row.instance as Record<string, unknown> | undefined;
    const instanceId = String(
      row.instanceId ?? inst?.instanceId ?? row.id ?? row.name ?? row.instanceName ?? '',
    ).trim();
    if (!instanceId) return null;
    const instanceName = String(
      row.instanceName ?? row.name ?? inst?.instanceName ?? inst?.name ?? instanceId,
    ).trim();
    const status = String(row.status ?? row.state ?? inst?.state ?? inst?.status ?? '').trim();
    const ownerJid =
      typeof row.ownerJid === 'string'
        ? row.ownerJid
        : typeof inst?.ownerJid === 'string'
          ? inst.ownerJid
          : undefined;
    return {
      instanceId,
      instanceName: instanceName || instanceId,
      status: status || undefined,
      ownerJid,
      existsInRemote: true,
    };
  }

  async getInstances() {
    let remoteRows: Record<string, unknown>[] = [];
    try {
      const res = await fetch(`${this.getWhatsMiauBaseUrl()}/v1/instance/fetchInstances`, {
        headers: this.getWhatsMiauHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        const arr = Array.isArray(data) ? data : (data as { value?: unknown[] })?.value;
        remoteRows = Array.isArray(arr) ? (arr as Record<string, unknown>[]) : [];
      }
    } catch {
      remoteRows = [];
    }

    const fromRemote = remoteRows
      .map((r) => this.normalizeRemoteInstanceRow(r))
      .filter((x): x is NonNullable<typeof x> => x != null);
    const remoteById = new Map(fromRemote.map((r) => [r.instanceId, r]));
    const remoteIds = new Set(remoteById.keys());

    let locals: WhatsAppInstance[] = [];
    try {
      locals = await this.instanceRepository.find({ relations: ['team'] });
    } catch {
      locals = [];
    }

    const localById = new Map(locals.map((l) => [l.instanceId, l]));
    const merged: Array<{
      instanceId: string;
      instanceName: string;
      status?: string;
      ownerJid?: string;
      team?: Team | null;
      existsInRemote: boolean;
    }> = [...remoteById.values()].map((r) => {
      const loc = localById.get(r.instanceId);
      return {
        ...r,
        team: loc?.team ?? null,
      };
    });

    for (const loc of locals) {
      if (!remoteIds.has(loc.instanceId)) {
        merged.push({
          instanceId: loc.instanceId,
          instanceName: loc.name,
          status: loc.status,
          ownerJid: loc.ownerJid ?? undefined,
          team: loc.team ?? null,
          existsInRemote: false,
        });
      }
    }

    return merged;
  }

  async createInstance(name: string, teamId?: number, apiKey?: string) {
    const res = await fetch(`${this.getWhatsMiauBaseUrl()}/v1/instance`, {
      method: 'POST',
      headers: this.getWhatsMiauHeaders(apiKey),
      body: JSON.stringify({ instanceName: name, webhook: { url: this.getCrmWebhookUrl() } })
    });
    return res.json();
  }

  async fetchWhatsMiauConnectionStateAndPersistLocal(
    instanceId: string,
  ): Promise<{ state: string; ownerJid: string | null }> {
    const raw = String(instanceId ?? '').trim();
    const idSeg = encodeURIComponent(raw);
    try {
      const base = this.getWhatsMiauBaseUrl().replace(/\/+$/, '');
      const response = await fetch(`${base}/v1/instance/connectionState/${idSeg}`, {
        headers: this.getWhatsMiauHeaders(),
      });
      if (!response.ok) {
        await this.persistLocalInstanceFromConnectionProbe(raw, { state: 'offline', ownerJid: null });
        return { state: 'offline', ownerJid: null };
      }
      const data = (await response.json()) as Record<string, unknown>;
      const inst = data.instance as Record<string, unknown> | undefined;
      const state = String(inst?.state ?? data.state ?? 'offline');
      const ownerRaw = data.ownerJid ?? inst?.ownerJid;
      const ownerJid =
        ownerRaw != null && String(ownerRaw).trim() ? String(ownerRaw).trim() : null;
      await this.persistLocalInstanceFromConnectionProbe(raw, { state, ownerJid });
      return { state, ownerJid };
    } catch {
      await this.persistLocalInstanceFromConnectionProbe(raw, { state: 'offline', ownerJid: null }).catch(
        () => undefined,
      );
      return { state: 'offline', ownerJid: null };
    }
  }

  private async persistLocalInstanceFromConnectionProbe(
    instanceId: string,
    probe: { state: string; ownerJid: string | null },
  ): Promise<void> {
    const raw = String(instanceId ?? '').trim();
    if (!raw) return;
    const row = await this.instanceRepository.findOne({ where: { instanceId: raw } });
    if (!row) return;

    const st = String(probe.state ?? '').toLowerCase();
    row.status = st === 'open' || st === 'connected' ? 'connected' : 'disconnected';

    if (probe.ownerJid) {
      row.ownerJid = probe.ownerJid;
      const digits = this.phonePrefixForWhatsmeowCleanup(row);
      if (digits) row.ownerPhone = digits;
    }

    await this.instanceRepository.save(row);
  }

  async resetWhatsmeowStoreForCrmInstance(
    instanceId: string,
    opts?: { logoutWhatsMiauFirst?: boolean; phonePrefixDigitsOverride?: string },
  ): Promise<{ ok: true; phonePrefix: string; pattern: string }> {
    const raw = String(instanceId ?? '').trim();
    if (!raw) throw new BadRequestException('instanceId é obrigatório');

    const row = await this.instanceRepository.findOne({ where: { instanceId: raw } });
    if (!row) throw new NotFoundException('Instância não encontrada no CRM');

    const override = String(opts?.phonePrefixDigitsOverride ?? '').replace(/\D/g, '');
    const prefix =
      override.length >= 10 ? override : this.phonePrefixForWhatsmeowCleanup(row);
    if (!prefix) {
      throw new BadRequestException(
        'Não há ownerJid/ownerPhone no CRM para obter o prefixo do número. Aguarde a instância ficar online, ' +
          'defina ownerPhone na instância, ou envie phonePrefixDigits no body (ex.: 554588206525).',
      );
    }

    const enc = encodeURIComponent(raw);
    const base = this.getWhatsMiauBaseUrl().replace(/\/+$/, '');
    const headers = this.getWhatsMiauHeaders();

    if (opts?.logoutWhatsMiauFirst !== false) {
      await fetch(`${base}/v1/instance/logout/${enc}`, { method: 'DELETE', headers }).catch(() => {});
    }

    await this.deepCleanWhatsmeowStoreTables(prefix);

    return { ok: true, phonePrefix: prefix, pattern: `${prefix}%` };
  }

  async deleteInstance(instanceId: string, opts?: { forceLocal?: boolean }) {
    const raw = String(instanceId ?? '').trim();
    if (!raw) {
      throw new BadRequestException('instanceId é obrigatório');
    }

    const localRow = await this.instanceRepository.findOne({ where: { instanceId: raw } });

    if (opts?.forceLocal) {
      await this.tryDeepCleanWhatsmeowStoreForInstanceRow(localRow);
      await this.instanceRepository.delete({ instanceId: raw });
      return { success: true, localOnly: true };
    }

    const enc = encodeURIComponent(raw);
    const base = this.getWhatsMiauBaseUrl().replace(/\/+$/, '');
    const headers = this.getWhatsMiauHeaders();

    await fetch(`${base}/v1/instance/logout/${enc}`, { method: 'DELETE', headers }).catch(() => {});

    const attempts: { method: string; url: string; body?: string }[] = [
      { method: 'DELETE', url: `${base}/v1/instance/delete/${enc}` },
      { method: 'DELETE', url: `${base}/instance/delete/${enc}` },
      { method: 'POST', url: `${base}/v1/instance/delete/${enc}`, body: '{}' },
      { method: 'POST', url: `${base}/instance/delete/${enc}`, body: '{}' },
    ];

    let lastStatus = 0;
    let lastText = '';
    let ok = false;

    for (const a of attempts) {
      try {
        const r = await fetch(a.url, {
          method: a.method,
          headers: a.body
            ? { ...headers, 'Content-Type': 'application/json' }
            : headers,
          body: a.body,
        });
        lastStatus = r.status;
        lastText = await r.text().catch(() => '');
        if (r.ok || r.status === 404) {
          ok = true;
          break;
        }
      } catch {
      }
    }

    if (!ok) {
      throw new BadGatewayException(
        lastText?.trim() ||
          (lastStatus
            ? `WhatsMiau recusou a exclusão da instância (${lastStatus})`
            : 'Não foi possível contatar o WhatsMiau para excluir a instância.'),
      );
    }

    await this.tryDeepCleanWhatsmeowStoreForInstanceRow(localRow);
    await this.instanceRepository.delete({ instanceId: raw });
    return { success: true };
  }

  async getAgents() {
    return this.userRepository.find({
      order: { name: 'ASC' },
    });
  }

  async getTeams() {
    return this.teamRepository.find({ order: { name: 'ASC' } });
  }

  async getTeamsForUser(userId: number) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['teams'],
    });
    return user?.teams ?? [];
  }

  async markConversationRead(id: number) {
    const conv = await this.conversationRepository.findOne({ where: { id } });
    if (!conv) throw new NotFoundException('Conversation not found');
    const at = conv.lastInteraction ?? new Date();
    conv.lastReadInteraction = at;
    await this.conversationRepository.save(conv);
    return { id: conv.id, lastReadInteraction: at.toISOString?.() ?? String(at) };
  }

  async updateConversationKanbanStatus(id: number, kanbanStatus: string) {
    const conv = await this.conversationRepository.findOne({
      where: { id },
      relations: ['contact', 'agent', 'team'],
    });
    if (!conv) throw new NotFoundException('Conversation not found');
    conv.kanbanStatus = String(kanbanStatus || 'new');
    await this.conversationRepository.save(conv);
    this.chatGateway.emitKanbanStatusUpdated({ id: conv.id, kanbanStatus: conv.kanbanStatus });
    this.chatGateway.emitConversationUpdated(conv);
    return conv;
  }

  async updateConversationStatus(
    id: number,
    status: string,
    options?: { sendCsat?: boolean },
  ) {
    const conv = await this.conversationRepository.findOne({
      where: { id },
      relations: ['contact', 'agent', 'team'],
    });
    if (!conv) throw new NotFoundException('Conversation not found');

    const s = String(status || '').toLowerCase();
    const closing =
      s === 'finalizado' ||
      s === 'closed' ||
      s === 'archived' ||
      s === 'fechado' ||
      s === 'arquivado';

    if (closing) {
      conv.status = s === 'archived' || s === 'arquivado' ? 'archived' : 'closed';
      conv.closedAt = new Date();
      if (conv.kanbanStatus !== 'finished') conv.kanbanStatus = 'finished';
    } else if (s === 'active' || s === 'ativo' || s === 'aberto') {
      conv.status = 'active';
      conv.closedAt = null;
    } else {
      conv.status = status;
    }

    await this.conversationRepository.save(conv);

    if (options?.sendCsat === true) {
      try {
        await this.sendCsatListOnDemand(id);
      } catch {
      }
    }

    this.chatGateway.emitConversationUpdated(conv);
    return conv;
  }

  async getCrmSettings() {
    const rows = await this.crmSettingsRepository.find({ take: 1 });
    return rows[0] || this.crmSettingsRepository.save(this.crmSettingsRepository.create({}));
  }

  async saveCrmSettings(data: any) {
    const settings = await this.getCrmSettings();
    Object.assign(settings, data);
    return this.crmSettingsRepository.save(settings);
  }

  async getCsatConfig() {
    const cfg = await this.csatConfigRepository.findOne({ where: { id: 1 } });
    return cfg || this.csatConfigRepository.save(this.csatConfigRepository.create({ id: 1 }));
  }

  async saveCsatConfig(data: any) {
    return this.csatConfigRepository.save({ id: 1, ...data });
  }

  async findChatbots(archived = false) { return this.chatbotRepository.find({ where: { archived }, relations: ['team'] }); }
  async findChatbotsForSchedule() { return this.findChatbots(false); }
  async getChatbotById(id: number) { return this.chatbotRepository.findOneOrFail({ where: { id }, relations: ['team'] }); }
  async createChatbot(data: any) { return this.chatbotRepository.save(this.chatbotRepository.create(data)); }
  async updateChatbot(id: number, data: any) { await this.chatbotRepository.update(id, data); return this.getChatbotById(id); }
  async archiveChatbot(id: number, archived: boolean) { await this.chatbotRepository.update(id, { archived }); return { ok: true }; }
  async getChatbotFlow(id: number) { const cb = await this.getChatbotById(id); return cb.flowJson ? JSON.parse(cb.flowJson) : null; }
  async saveChatbotFlow(id: number, flow: any) { await this.chatbotRepository.update(id, { flowJson: JSON.stringify(flow) }); return { ok: true }; }
  async publishChatbot(id: number) { await this.chatbotRepository.update(id, { active: true }); return { ok: true }; }
  async startChatbotForConversation(id: number, cbId: number) { return { status: 'started' }; }
  async createInternalNote(conversationId: number, body: string) {
    const message = await this.messageRepository.save(
      this.messageRepository.create({
        conversation: { id: conversationId } as any,
        body,
        fromMe: true,
        isInternalNote: true,
      }),
    );
    this.chatGateway.sendMessage(`conv_${conversationId}`, message, conversationId);
    await this.conversationRepository.update(conversationId, {
      updatedAt: new Date(),
      lastInteraction: new Date(),
    });
    return message;
  }
  async acceptAttendance(conversationId: number, agentId: number) {
    const conv = await this.conversationRepository.findOne({
      where: { id: conversationId },
      relations: ['contact', 'agent', 'team'],
    });
    if (!conv) throw new NotFoundException('Conversation not found');
    const agent = await this.userRepository.findOne({ where: { id: agentId } });
    if (!agent) throw new BadRequestException('Agent not found');
    conv.awaitingAgentAccept = false;
    conv.agent = agent;
    await this.conversationRepository.save(conv);

    const att = await this.attendanceRepository.findOne({
      where: { conversation: { id: conversationId } },
      order: { createdAt: 'DESC' },
    });
    if (att) {
      att.acceptedAt = new Date();
      if (att.status === 'pending_accept') att.status = 'open';
      await this.attendanceRepository.save(att);
    }

    this.chatGateway.emitConversationUpdated(conv);
    return conv;
  }

  async transferToAgent(id: number, agentId: number) {
    const conv = await this.conversationRepository.findOne({
      where: { id },
      relations: ['contact', 'agent', 'team'],
    });
    if (!conv) throw new NotFoundException('Conversation not found');
    const agent = await this.userRepository.findOne({ where: { id: agentId } });
    if (!agent) throw new BadRequestException('Agent not found');
    conv.agent = agent;
    await this.conversationRepository.save(conv);
    this.chatGateway.emitConversationUpdated(conv);
    return conv;
  }

  async transferToTeam(id: number, teamId: number) {
    const conv = await this.conversationRepository.findOne({
      where: { id },
      relations: ['contact', 'agent', 'team'],
    });
    if (!conv) throw new NotFoundException('Conversation not found');
    const team = await this.teamRepository.findOne({ where: { id: teamId } });
    if (!team) throw new BadRequestException('Team not found');
    conv.team = team;
    await this.conversationRepository.save(conv);
    this.chatGateway.emitConversationUpdated(conv);
    return conv;
  }
  async ensureAttendanceForInbound(params: any) { }
  async assertAgentOutboundAllowed(id: number, conv: any) { }
  async runChatbotForIncomingMessage(params: any) { return { status: 'ignored' }; }
  async trySendBusinessHoursOfflineReply(params: any) { }
  async handleCsatListResponse(params: any) { }
  async sendCsatListOnDemand(id: number) { return { ok: true }; }
  async syncWithWhatsMiau(id: string) { return { status: 'success' }; }
  async updateInstance(
    instanceId: string,
    data: { name?: string; ownerJid?: string; ownerPhone?: string; status?: string },
  ) {
    const raw = String(instanceId ?? '').trim();
    if (!raw) throw new BadRequestException('instanceId é obrigatório');
    const row = await this.instanceRepository.findOne({ where: { instanceId: raw } });
    if (!row) throw new NotFoundException('Instância não encontrada no CRM');

    if (typeof data?.name === 'string' && data.name.trim()) {
      row.name = data.name.trim();
    }
    if (data?.ownerJid !== undefined) {
      const j = String(data.ownerJid ?? '').trim();
      row.ownerJid = j || null!;
    }
    if (data?.ownerPhone !== undefined) {
      const d = String(data.ownerPhone ?? '').replace(/\D/g, '');
      row.ownerPhone = d.length >= 10 ? d : null!;
    }
    if (typeof data?.status === 'string' && data.status.trim()) {
      row.status = data.status.trim();
    }

    await this.instanceRepository.save(row);
    return { ok: true };
  }
  async seedTeams() { return { status: 'success' }; }

  async sendPixPayment(body: {
    conversationId: number;
    /** Nome do favorecido */
    name: string;
    /** CPF, CNPJ, EMAIL, PHONE ou EVP (aleatória → EVP no JSON) */
    keyType: string;
    /** Chave PIX */
    key: string;
    /** Valor em reais vindos do front (ex.: 0.01 → 1 centavo) */
    amount: number;
    description: string;
    title: string;
  }): Promise<Message> {
    const conversationId = Number(body?.conversationId);
    if (!Number.isFinite(conversationId) || conversationId < 1) {
      throw new BadRequestException('conversationId inválido');
    }
    const title = String(body?.title ?? '').trim();
    const description = String(body?.description ?? '').trim();
    const name = String(body?.name ?? '').trim();
    const key = String(body?.key ?? '').trim();
    const amountNum = Number(body?.amount);
    if (!title) throw new BadRequestException('title é obrigatório');
    if (!description) throw new BadRequestException('description é obrigatória');
    if (!name) throw new BadRequestException('name (recebedor) é obrigatório');
    if (!key) throw new BadRequestException('key (chave PIX) é obrigatória');
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      throw new BadRequestException('amount deve ser um número maior que zero');
    }

    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId },
      relations: ['contact'],
    });
    if (!conversation?.contact) throw new NotFoundException('Conversa não encontrada');

    this.assertAgentOutboundAllowed(conversationId, conversation);

    const instanceId = conversation.instanceId || 'Vendas';
    const cc = this.configService.get<string>('WHATSAPP_DEFAULT_COUNTRY_DIGITS')?.trim() || '55';
    const normalizedPhone = normalizePhoneDigitsForWhatsApp(conversation.contact.phone, cc);
    const sendNumber = whatsappSendNumberFromStoredPhone(normalizedPhone);

    const valorCentavos = Math.round(amountNum * 100);
    if (valorCentavos < 1) {
      throw new BadRequestException('Valor muito pequeno: use pelo menos R$ 0,01');
    }

    const base = this.getWhatsMiauBaseUrl().replace(/\/+$/, '');
    const url = `${base}/v1/instance/${encodeURIComponent(instanceId)}/message/buttons`;

    const buttonParams = {
      display_text: 'Pagar com PIX',
      currency: 'BRL',
      total_amount: {
        value: valorCentavos,
        offset: 100,
      },
      reference_id: `PIX${Date.now()}`,
      type: 'physical-goods',
      payment_settings: [
        {
          type: 'pix_static_code',
          pix_static_code: {
            merchant_name: name,
            key,
            key_type: normalizePixKeyTypeForNative(body.keyType),
          },
        },
      ],
    };

    const payload = {
      number: sendNumber,
      title,
      description,
      footer: 'Pagamento seguro via PIX',
      buttons: [
        {
          name: 'payment_info',
          buttonParamsJSON: JSON.stringify(buttonParams),
        },
      ],
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: this.getWhatsMiauHeaders(),
      body: JSON.stringify(payload),
    });

    const upstreamText = await res.text().catch(() => '');

    if (!res.ok) {
      console.error('[PIX_DEBUG_FATAL]', upstreamText);
      throw new BadGatewayException(`WhatsMiau rejeitou o PIX: ${upstreamText}`);
    }

    const externalId = this.parseWhatsMiauExternalIdFromResponseText(upstreamText);

    return this.createMessage(
      conversationId,
      `💳 *Cobrança PIX Enviada*\nValor: R$ ${amountNum.toFixed(2)}`,
      true,
      undefined,
      externalId,
      undefined,
      undefined,
      { type: 'pix_button' },
    );
  }
  
  async findConversationsForContact(id: number) { return []; }
  async injectDevTestProfilePic(id: number, url?: string) { return null; }
  async findAllMessageTemplates() { return this.messageTemplateRepository.find(); }
  async createMessageTemplate(data: any) { return this.messageTemplateRepository.save(this.messageTemplateRepository.create(data)); }
  async findMessageTemplateById(id: number) { return this.messageTemplateRepository.findOneOrFail({ where: { id } }); }
  async updateMessageTemplate(id: number, data: any) { await this.messageTemplateRepository.update(id, data); return { ok: true }; }
  async deleteMessageTemplate(id: number) { await this.messageTemplateRepository.delete(id); return { ok: true }; }
  async countPendingScheduledMessages(id: number) { return 0; }
  async findPendingScheduledMessagesForContact(id: number) { return []; }
  async createScheduledMessage(data: any) { return { id: 1 }; }
  async cancelScheduledMessage(id: number, cId: number) { return { ok: true }; }
  
  private normalizePositiveIntIds(raw: number[]): number[] {
    return [...new Set(raw.map(Number).filter((n) => Number.isFinite(n) && n > 0))];
  }

  private async removeConversationGraph(manager: EntityManager, conversationIds: number[]): Promise<void> {
    if (conversationIds.length === 0) return;
    await manager.getRepository(Message).delete({ conversation: { id: In(conversationIds) } });
    await manager.getRepository(ChatbotSession).delete({ conversation: { id: In(conversationIds) } });
    await manager.getRepository(CsatRating).delete({ conversation: { id: In(conversationIds) } });
    await manager.getRepository(Attendance).delete({ conversation: { id: In(conversationIds) } });
    await manager.getRepository(Conversation).delete({ id: In(conversationIds) });
  }

  async bulkDeleteConversations(ids: number[]): Promise<{ deleted: number }> {
    const clean = this.normalizePositiveIntIds(ids);
    if (clean.length === 0) return { deleted: 0 };

    let removedIds: number[] = [];
    await this.dataSource.transaction(async (manager) => {
      const existing = await manager.getRepository(Conversation).find({
        where: { id: In(clean) },
        select: ['id'],
      });
      const toRemove = existing.map((c) => c.id);
      if (toRemove.length === 0) return;
      await this.removeConversationGraph(manager, toRemove);
      removedIds = toRemove;
    });

    if (removedIds.length > 0) {
      this.chatGateway.emitConversationsRemoved(removedIds);
    }
    return { deleted: removedIds.length };
  }

  async bulkDeleteContacts(ids: number[]): Promise<{ deleted: number }> {
    const clean = this.normalizePositiveIntIds(ids);
    if (clean.length === 0) return { deleted: 0 };

    let removedContactIds: number[] = [];
    await this.dataSource.transaction(async (manager) => {
      const contacts = await manager.getRepository(Contact).find({
        where: { id: In(clean) },
        select: ['id'],
      });
      const contactIds = contacts.map((c) => c.id);
      if (contactIds.length === 0) return;

      const convs = await manager.getRepository(Conversation).find({
        where: { contact: { id: In(contactIds) } },
        select: ['id'],
      });
      const convIds = convs.map((c) => c.id);
      await this.removeConversationGraph(manager, convIds);

      await manager.getRepository(ScheduledMessage).delete({ contact: { id: In(contactIds) } });
      await manager.getRepository(PanelItem).delete({ contact: { id: In(contactIds) } });
      await manager.getRepository(Contact).delete({ id: In(contactIds) });
      removedContactIds = contactIds;
    });

    if (removedContactIds.length > 0) {
      this.chatGateway.emitContactsRemoved(removedContactIds);
    }
    return { deleted: removedContactIds.length };
  }

  async deleteContact(id: number): Promise<{ success: boolean }> {
    const contact = await this.contactRepository.findOne({ where: { id } });
    if (!contact) throw new NotFoundException('Contact not found');
    const { deleted } = await this.bulkDeleteContacts([id]);
    return { success: deleted > 0 };
  }

  async upsertWhatsappGroupMetadata(inst: string, jid: string, data: any) { }
  async tryEnrichGroupMetadataFromRemote(inst: string, jid: string) { }
  async processDueScheduledMessages() { }
  private async closeActiveAttendancesForConversation(id: number) { }

}