import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  StreamableFile,
  Headers,
  Req,
  UnauthorizedException,
  BadGatewayException,
  BadRequestException,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Express } from 'express';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { ConfigService } from '@nestjs/config';
import { ChatService } from './chat.service';
import { BusinessHoursService } from './settings/business-hours.service';
import {
  contactPhoneFromRemoteJid,
  normalizePhoneDigitsForWhatsApp,
  pickProfilePicUrl,
  remoteJidFromStoredPhone,
  whatsappSendNumberFromStoredPhone,
} from './whatsapp-jid.util';
import {
  normalizeOutboundSenderMetadata,
  serializeSenderMetadata,
  type MessageSenderMetadata,
} from './message-sender-metadata';
import { stripCrmReplyMarkerForPersistence } from './crm-reply-text.util';

@Controller('chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly configService: ConfigService,
    private readonly businessHoursService: BusinessHoursService,
  ) {}

  /** Corpo enriquecido para o conector (WhatsMiau / Evolution): number, text, to, type, content, metadata, quoted. */
  private buildWhatsMiauOutboundBody(
    storedPhone: string,
    text: string,
    meta: MessageSenderMetadata,
    quoted?: { stanzaId: string; preview?: string },
  ): Record<string, unknown> {
    const cleanText = stripCrmReplyMarkerForPersistence(text);
    const cc =
      this.configService.get<string>('WHATSAPP_DEFAULT_COUNTRY_DIGITS')?.trim() || '55';
    const normalized = normalizePhoneDigitsForWhatsApp(storedPhone, cc);
    const sendNumber = whatsappSendNumberFromStoredPhone(normalized);
    const to = remoteJidFromStoredPhone(normalized);
    const out: Record<string, unknown> = {
      number: sendNumber,
      text: cleanText,
      to,
      type: 'text',
      content: cleanText,
    };
    if (serializeSenderMetadata(meta)) {
      out.metadata = {
        sender_name: meta.sender_name,
        sender_role: meta.sender_role,
        source: meta.source,
        origin_type: meta.origin_type,
      };
    }
    const qid = String(quoted?.stanzaId ?? '').trim();
    if (qid) {
      out.quoted = {
        key: {
          id: qid,
          stanzaId: qid,
        },
        message: {
          conversation: String(quoted?.preview ?? '').slice(0, 4096),
        },
      };
    }
    return out;
  }

  // Para debug: logamos apenas as primeiras chamadas do webhook após iniciar o server,
  // evitando poluir o console em produção.
  private webhookDebugCount = 0;
  private webhookAuthDebugCount = 0;

  private sendTextDebugCount = 0;
  private reactionMappingDebugCount = 0;
  private reactionSendDebugCount = 0;

  private getWhatsMiauBaseUrl(): string {
    const baseUrl = this.configService.get<string>('WHATS_MIAU_BASE_URL');
    if (!baseUrl) throw new Error('Missing env: WHATS_MIAU_BASE_URL');
    return baseUrl;
  }

  private getWhatsMiauHeaders(): Record<string, string> {
    const apiKey = this.configService.get<string>('WHATS_MIAU_API_KEY');
    if (!apiKey) return {} as Record<string, string>;
    return { apikey: apiKey };
  }

  @Get('instances')
  async getInstances() {
    return this.chatService.getInstances();
  }

  @Get('agents')
  async getAgents() {
    return this.chatService.getAgents();
  }

  @Get('teams')
  async getTeams() {
    return this.chatService.getTeams();
  }

  /** Equipes do usuário logado (tabela associativa `users_teams_team`). */
  @Get('teams/mine')
  @UseGuards(JwtAuthGuard)
  async getMyTeams(@Req() req: { user: { userId: number } }) {
    return this.chatService.getTeamsForUser(req.user.userId);
  }

  @Get('message-templates')
  async listMessageTemplates() {
    return this.chatService.findAllMessageTemplates();
  }

  @Post('message-templates')
  async createMessageTemplate(
    @Body()
    body: {
      name?: string;
      content?: string;
      parameters?: Record<string, string>;
      teams?: Array<{ id: number; name: string }>;
      mediaType?: string;
      channelType?: string;
      templateType?: string;
      buttons?: unknown[];
    },
  ) {
    const b = body || {};
    return this.chatService.createMessageTemplate({
      ...b,
      name: b.name ?? '',
      content: b.content ?? '',
    });
  }

  @Get('message-templates/:id')
  async getMessageTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.chatService.findMessageTemplateById(id);
  }

  @Put('message-templates/:id')
  async updateMessageTemplate(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      name?: string;
      content?: string;
      parameters?: Record<string, string>;
      teams?: Array<{ id: number; name: string }>;
      mediaType?: string;
      channelType?: string;
      templateType?: string;
      buttons?: unknown[];
    },
  ) {
    return this.chatService.updateMessageTemplate(id, body || {});
  }

  @Delete('message-templates/:id')
  async deleteMessageTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.chatService.deleteMessageTemplate(id);
  }

  @Get('scheduled-messages/pending-count')
  async getScheduledPendingCount(@Query('contactId', ParseIntPipe) contactId: number) {
    const count = await this.chatService.countPendingScheduledMessages(contactId);
    return { count };
  }

  @Get('scheduled-messages')
  async listScheduledMessages(@Query('contactId', ParseIntPipe) contactId: number) {
    return this.chatService.findPendingScheduledMessagesForContact(contactId);
  }

  @Post('scheduled-messages')
  @UseGuards(JwtAuthGuard)
  async createScheduledMessage(
    @Req() req: { user: { userId: number } },
    @Body()
    body: {
      contactId?: number;
      scheduledAt?: string;
      targetType?: 'template' | 'chatbot';
      targetId?: number;
      metadata?: Record<string, unknown>;
    },
  ) {
    const b = body || {};
    return this.chatService.createScheduledMessage({
      contactId: Number(b.contactId),
      scheduledAt: String(b.scheduledAt ?? ''),
      targetType: b.targetType === 'chatbot' ? 'chatbot' : 'template',
      targetId: Number(b.targetId),
      metadata: b.metadata,
      authUserId: req.user.userId,
    });
  }

  @Delete('scheduled-messages/:id')
  async cancelScheduledMessageEndpoint(
    @Param('id', ParseIntPipe) id: number,
    @Query('contactId', ParseIntPipe) contactId: number,
  ) {
    return this.chatService.cancelScheduledMessage(id, contactId);
  }

  /** Alias para clientes que usam GET/POST /chat/templates */
  @Get('templates')
  async listMessageTemplatesAlias() {
    return this.chatService.findAllMessageTemplates();
  }

  @Post('templates')
  async createMessageTemplateAlias(
    @Body()
    body: {
      name?: string;
      content?: string;
      parameters?: Record<string, string>;
      teams?: Array<{ id: number; name: string }>;
      mediaType?: string;
      channelType?: string;
      templateType?: string;
      buttons?: unknown[];
    },
  ) {
    const b = body || {};
    return this.chatService.createMessageTemplate({
      ...b,
      name: b.name ?? '',
      content: b.content ?? '',
    });
  }

  /** Alias REST /chat/templates/:id */
  @Get('templates/:id')
  async getMessageTemplateAlias(@Param('id', ParseIntPipe) id: number) {
    return this.chatService.findMessageTemplateById(id);
  }

  @Put('templates/:id')
  async updateMessageTemplateAlias(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      name?: string;
      content?: string;
      parameters?: Record<string, string>;
      teams?: Array<{ id: number; name: string }>;
      mediaType?: string;
      channelType?: string;
      templateType?: string;
      buttons?: unknown[];
    },
  ) {
    return this.chatService.updateMessageTemplate(id, body || {});
  }

  @Delete('templates/:id')
  async deleteMessageTemplateAlias(@Param('id', ParseIntPipe) id: number) {
    return this.chatService.deleteMessageTemplate(id);
  }

  @Get('csat')
  async getCsatConfig() {
    return this.chatService.getCsatConfig();
  }

  @Post('csat')
  async saveCsatConfig(
    @Body()
    body: {
      enabled?: boolean;
      message?: string;
      enabledInstanceIds?: string[];
    },
  ) {
    return this.chatService.saveCsatConfig(body || {});
  }

  @Get('crm-settings')
  async getCrmSettings() {
    return this.chatService.getCrmSettings();
  }

  @Post('crm-settings')
  async saveCrmSettings(
    @Body()
    body: {
      protocolGateEnabled?: boolean;
      protocolWelcomeMessageEnabled?: boolean;
      offlineAutoReplyEnabled?: boolean;
      offlineMessage?: string | null;
      telegramIntegrationEnabled?: boolean;
    },
  ) {
    return this.chatService.saveCrmSettings(body || {});
  }

  /** Cobrança PIX com botão (WhatsMiau `POST …/message/sendButtons/:instance`). */
  @Post('send-pix')
  async sendPixPayment(
    @Body()
    body: {
      conversationId: number;
      name: string;
      keyType: string;
      key: string;
      /** Valor em reais (ex.: 0.01). */
      amount: number;
      description: string;
      title: string;
    },
  ) {
    return this.chatService.sendPixPayment(body);
  }

  /** Descontinuado — use `POST /chat/send-pix` (botão PIX via sendButtons). */
  @Post('send-review-and-pay')
  async sendReviewAndPay() {
    throw new BadRequestException(
      'Endpoint descontinuado. Use POST /chat/send-pix com cobrança PIX por botões (WhatsMiau sendButtons).',
    );
  }

  @Get('chatbots')
  async getChatbots() {
    return this.chatService.findChatbots(false);
  }

  /** Lista de fluxos/chatbots para agendamento (evita conflito com :id — rota estática antes). */
  @Get('chatbots/flows')
  async listChatbotFlowsForScheduling() {
    return this.chatService.findChatbotsForSchedule();
  }

  @Get('chatbots/:id')
  async getChatbotById(@Param('id') id: number) {
    const chatbot = await this.chatService.getChatbotById(id);
    if (!chatbot) throw new BadRequestException('Chatbot not found');
    return chatbot;
  }

  @Post('chatbots')
  async createChatbot(
    @Body()
    body: {
      name: string;
      description?: string;
      channelType?: string;
      mode?: string;
      teamId?: number;
      instanceIds?: string[];
      agentIds?: number[];
      flowJson?: string;
    },
  ) {
    return this.chatService.createChatbot(body);
  }

  @Post('chatbots/:id/update')
  async updateChatbot(
    @Param('id') id: number,
    @Body()
    body: {
      name?: string;
      description?: string | null;
      channelType?: string;
      mode?: string;
      teamId?: number | null;
      active?: boolean;
      archived?: boolean;
      instanceIds?: string[];
      agentIds?: number[];
    },
  ) {
    return this.chatService.updateChatbot(id, body);
  }

  @Post('chatbots/:id/archive')
  async archiveChatbot(@Param('id') id: number, @Body() body: { archived?: boolean }) {
    return this.chatService.archiveChatbot(id, Boolean(body?.archived ?? true));
  }

  @Get('chatbots/:id/flow')
  async getChatbotFlow(@Param('id') id: number) {
    return this.chatService.getChatbotFlow(id);
  }

  @Post('chatbots/:id/flow')
  async saveChatbotFlow(@Param('id') id: number, @Body() body: { flow: any }) {
    return this.chatService.saveChatbotFlow(id, body?.flow);
  }

  @Post('chatbots/:id/publish')
  async publishChatbot(@Param('id') id: number) {
    return this.chatService.publishChatbot(id);
  }

  @Post('conversations/:id/start-chatbot')
  async startChatbot(@Param('id') id: string, @Body() body: { chatbotId: number }) {
    const n = Number(id);
    if (!Number.isFinite(n)) throw new BadRequestException('Invalid conversation id');
    if (!body?.chatbotId) throw new BadRequestException('Missing chatbotId');
    return this.chatService.startChatbotForConversation(n, Number(body.chatbotId));
  }

  @Post('conversations/:id/internal-note')
  async createInternalNote(@Param('id') id: string, @Body() body: { body: string }) {
    const n = Number(id);
    if (!Number.isFinite(n)) throw new BadRequestException('Invalid conversation id');
    const text = String(body?.body || '').trim();
    if (!text) throw new BadRequestException('Note body is required');
    return this.chatService.createInternalNote(n, text);
  }

  @Post('instances')
  async createInstance(@Body() body: { name: string; teamId?: number; apiKey?: string }) {
    return this.chatService.createInstance(body.name, body.teamId, body.apiKey);
  }

  @Post('instances/:instanceId/update')
  async updateInstance(
    @Param('instanceId') instanceId: string,
    @Body() body: { name?: string; ownerJid?: string; ownerPhone?: string; status?: string },
  ) {
    return this.chatService.updateInstance(instanceId, body);
  }

  @Post('delete-instance/:instanceId')
  async deleteInstance(
    @Param('instanceId') instanceId: string,
    @Query('forceLocal') forceLocal?: string,
  ) {
    const fl = forceLocal === '1' || String(forceLocal).toLowerCase() === 'true';
    return this.chatService.deleteInstance(instanceId, { forceLocal: fl });
  }

  /**
   * Corrige estado quebrado no Postgres do whatsmeow (FK em whatsmeow_contacts).
   * Body: `{ "confirm": "RESET_WHATSMEOW_STORE", "skipLogout"?: false }`
   */
  @Post('instances/:instanceId/reset-whatsmeow-store')
  async resetWhatsmeowStore(
    @Param('instanceId') instanceId: string,
    @Body() body?: { confirm?: string; skipLogout?: boolean; phonePrefixDigits?: string },
  ) {
    if (body?.confirm !== 'RESET_WHATSMEOW_STORE') {
      throw new BadRequestException('Envie JSON: { "confirm": "RESET_WHATSMEOW_STORE" }');
    }
    return this.chatService.resetWhatsmeowStoreForCrmInstance(instanceId, {
      logoutWhatsMiauFirst: body?.skipLogout !== true,
      phonePrefixDigitsOverride: body?.phonePrefixDigits,
    });
  }

  @Post('seed-teams')
  async seedTeams() {
    return this.chatService.seedTeams();
  }

  @Get('conversations')
  async getConversations(@Param('instanceId') instanceId?: string) {
    return this.chatService.findAllConversations(instanceId);
  }

  @Get('conversations/:id/messages')
  async getMessages(@Param('id') id: number) {
    return this.chatService.findMessagesByConversation(id);
  }

  /**
   * Áudio gravado no CRM: multipart `file` → MinIO `audio/…` → conector `sendWhatsAppAudio/:instance` (PTT).
   * Campos opcionais: quotedStanzaId, quotedPreview, metadata (JSON string, mesmo padrão de /chat/messages).
   */
  @Post('conversations/:id/voice-message')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 16 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        const ok =
          /^audio\//i.test(file.mimetype) ||
          file.mimetype === 'application/ogg' ||
          file.mimetype === 'application/octet-stream';
        if (!ok) {
          cb(new BadRequestException('Envie um arquivo de áudio'), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  async sendVoiceMessage(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { quotedStanzaId?: string; quotedPreview?: string; metadata?: string },
  ) {
    const conversationId = Number(id);
    if (!Number.isFinite(conversationId) || conversationId < 1) {
      throw new BadRequestException('conversationId inválido');
    }
    if (!file?.buffer?.length) {
      throw new BadRequestException('Arquivo de áudio obrigatório');
    }

    let parsedMeta: Partial<MessageSenderMetadata> | undefined;
    try {
      if (body?.metadata && typeof body.metadata === 'string' && body.metadata.trim()) {
        parsedMeta = JSON.parse(body.metadata) as Partial<MessageSenderMetadata>;
      }
    } catch {
      parsedMeta = undefined;
    }

    const senderMeta = normalizeOutboundSenderMetadata(parsedMeta, {
      origin_type: 'human',
      source: 'CRM_Manual',
    });

    return this.chatService.sendOutboundVoiceMessage(conversationId, file, {
      quotedStanzaId: body?.quotedStanzaId,
      quotedPreview: body?.quotedPreview,
      senderMetadata: senderMeta,
    });
  }

  @Post('conversations/:id/accept-attendance')
  async acceptAttendance(
    @Param('id') id: string,
    @Body() body: { agentId?: number },
  ) {
    const agentId = Number(body?.agentId);
    if (!Number.isFinite(agentId) || agentId < 1) {
      throw new BadRequestException('agentId é obrigatório');
    }
    return this.chatService.acceptAttendance(Number(id), agentId);
  }

  @Post('messages')
  async sendMessage(
    @Body()
    body: {
      conversationId: number;
      phone?: string;
      text: string;
      instanceId?: string;
      /** Reply nativo (Evolution / WhatsMiau): id da mensagem citada (stanza). */
      quotedStanzaId?: string;
      quotedPreview?: string;
      /** Metadados do remetente (atendente logado, origem manual, etc.) */
      metadata?: Partial<MessageSenderMetadata>;
    },
  ) {
    let conversationId = body.conversationId;
    const instanceId = body.instanceId || 'main';
    const normalizedText = String(body?.text ?? '')
      .replace(/[\u200B-\u200D\uFEFF\u2060]/g, '')
      .trim();
    const isSyntheticReactionOutbound =
      /(?:^|[\s\n])(?:__reaction__|_reaction_|reaction|eaction)\s*[:：]\s*[^:：\s]+\s*[:：]\s*.+/i.test(
        normalizedText,
      );

    const senderMeta = isSyntheticReactionOutbound
      ? undefined
      : normalizeOutboundSenderMetadata(body.metadata, {
          origin_type: 'human',
          source: 'CRM_Manual',
        });

    const quotedStanzaId = String(body?.quotedStanzaId ?? '').trim();
    const quotedForMiau =
      quotedStanzaId && !isSyntheticReactionOutbound
        ? { stanzaId: quotedStanzaId, preview: String(body?.quotedPreview ?? '').trim() }
        : undefined;
    
    if (conversationId === 0 && body.phone) {
      const contact = await this.chatService.findOrCreateContact(body.phone, body.phone);
      const conversation = await this.chatService.findOrCreateConversation(contact.id, instanceId);
      conversationId = conversation.id;
    }

    const convForLock = await (this.chatService as any).conversationRepository.findOne({
      where: { id: conversationId },
    });
    this.chatService.assertAgentOutboundAllowed(conversationId, convForLock);

    // 1. Persist message in our DB (com header interno / metadata do remetente)
    const message = await this.chatService.createMessage(
      conversationId,
      body.text,
      true,
      undefined,
      undefined,
      undefined,
      senderMeta ?? undefined,
    );
    
    // 2. Trigger Go service for WhatsApp
    const conversation = await (this.chatService as any).conversationRepository.findOne({ 
      where: { id: conversationId },
      relations: ['contact']
    });
    
    if (conversation && !isSyntheticReactionOutbound && senderMeta) {
      try {
        const res = await fetch(`${this.getWhatsMiauBaseUrl()}/v1/message/sendText/${instanceId}`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            ...this.getWhatsMiauHeaders(),
          },
          body: JSON.stringify(
            this.buildWhatsMiauOutboundBody(
              conversation.contact.phone,
              body.text,
              senderMeta,
              quotedForMiau,
            ),
          ),
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          console.error('WhatsMiau sendText failed', {
            status: res.status,
            instanceId,
            phone: conversation.contact.phone,
            errText,
          });

          // Fallback: se a instância salva no CRM não existir mais no WhatsMiau (client nil),
          // tentamos reenviar usando a instância remota disponível (modo compatibilidade para single-tenant).
          const shouldFallback =
            res.status >= 500 &&
            String(errText || '').toLowerCase().includes('client is nil');

          if (shouldFallback) {
            try {
              const instRes = await fetch(`${this.getWhatsMiauBaseUrl()}/v1/instance/fetchInstances`, {
                method: 'GET',
                headers: { ...this.getWhatsMiauHeaders() },
              });
              const instPayload: any = instRes.ok ? await instRes.json() : null;
              const remote = Array.isArray(instPayload)
                ? instPayload
                : (Array.isArray(instPayload?.value) ? instPayload.value : []);

              const picked =
                remote.find((r: any) => r.id === instanceId || r.instanceId === instanceId || r.instanceName === instanceId) ||
                remote[0];

              const newInstanceId =
                picked?.id || picked?.instanceId || picked?.instanceName || null;

              if (newInstanceId && newInstanceId !== instanceId) {
                console.warn('WhatsMiau sendText fallback: remap instanceId', {
                  oldInstanceId: instanceId,
                  newInstanceId,
                });

                await (this.chatService as any).conversationRepository.update(conversationId, {
                  instanceId: newInstanceId,
                });

                const retryRes = await fetch(
                  `${this.getWhatsMiauBaseUrl()}/v1/message/sendText/${newInstanceId}`,
                  {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      ...this.getWhatsMiauHeaders(),
                    },
                    body: JSON.stringify(
                      this.buildWhatsMiauOutboundBody(
                        conversation.contact.phone,
                        body.text,
                        senderMeta,
                        quotedForMiau,
                      ),
                    ),
                  },
                );

                if (!retryRes.ok) {
                  const retryText = await retryRes.text().catch(() => '');
                  console.error('WhatsMiau sendText retry failed', {
                    status: retryRes.status,
                    newInstanceId,
                    phone: conversation.contact.phone,
                    retryText,
                  });
                }
              }
            } catch (fallbackErr) {
              console.error('WhatsMiau sendText fallback error:', fallbackErr);
            }
          }
        }

        // Se o WhatsMiau retornar a "chave" do message (stanzaId/id),
        // gravamos em `externalId` para que reações apontem para o alvo correto.
        if (res.ok) {
          try {
            // Importante: sempre ler como texto primeiro.
            // Alguns upstream retornam JSON, outros retornam texto/obj diferente.
            const upstreamText = await res.text().catch(() => '');
            let upstream: any = null;
            if (upstreamText) {
              try {
                upstream = JSON.parse(upstreamText);
              } catch {
                upstream = null;
              }
            }

            const externalId =
              // formato mais comum
              upstream?.key?.stanzaId ??
              upstream?.key?.id ??
              // variações
              upstream?.messageKey?.stanzaId ??
              upstream?.messageKey?.id ??
              upstream?.message?.key?.stanzaId ??
              upstream?.message?.key?.id ??
              upstream?.data?.key?.stanzaId ??
              upstream?.data?.key?.id ??
              // fallback
              upstream?.stanzaId ??
              upstream?.id ??
              upstream?.messageId;

            if (externalId) {
              const messageRepo = (this.chatService as any).messageRepository;
              const extStr = String(externalId);
              await messageRepo.update({ id: message.id }, { externalId: extStr });
              (message as any).externalId = extStr;
            } else if (upstreamText && this.sendTextDebugCount < 5) {
              this.sendTextDebugCount += 1;
              console.warn('WhatsMiau sendText: sem id/stanzaId detectável no retorno', {
                upstreamTextPreview: String(upstreamText).slice(0, 500),
              });
            } else if (upstream && this.sendTextDebugCount < 5) {
              this.sendTextDebugCount += 1;
              console.warn('WhatsMiau sendText: JSON recebido mas sem id/stanzaId detectável', {
                upstreamKeys: Object.keys(upstream ?? {}),
                upstreamPreview: JSON.stringify(upstream).slice(0, 500),
              });
            }
          } catch {
            // ignore: response body não era JSON
          }
        }
      } catch (error) {
        console.error('Failed to send message via WhatsMiau:', error);
      }
    }

    if (conversation && isSyntheticReactionOutbound) {
      try {
        // Esperado (pelo front): "<prefix>:<targetKey>:<emoji>"
        // Ex: "_reaction_:<externalId>:👍" ou "reaction:<externalId>:🙏"
        const rx =
          /^(?:__reaction__|_reaction_|reaction|eaction)\s*[:：]\s*([^:：\s]+)\s*[:：]\s*([\s\S]+)$/i;
        const match = normalizedText.match(rx);

        if (!match) {
          console.warn('[CHAT_DEBUG] synthetic reaction parsed as invalid', {
            normalizedTextPreview: normalizedText.slice(0, 80),
          });
          return message;
        }

        const targetKey = String(match[1] ?? '').trim();
        const emoji = String(match[2] ?? '').trim();

        if (!targetKey || !emoji) {
          console.warn('[CHAT_DEBUG] synthetic reaction missing targetKey/emoji');
          return message;
        }

        const instanceIdToUse = conversation.instanceId || instanceId;
        const remoteJid = remoteJidFromStoredPhone(conversation.contact.phone);

        // O campo `fromMe` da chave da reação deve refletir quem enviou a mensagem original
        // (a mensagem alvo da reação no WhatsApp).
        const messageRepo = (this.chatService as any).messageRepository;
        let targetFromMe = false;
        let targetExists = false;
        let targetExternalIdToUse: string | null = null;
        try {
          const targetMsg = await messageRepo.findOne({
            where: {
              conversation: { id: conversationId },
              externalId: targetKey,
            },
          });
          if (targetMsg) {
            targetFromMe = Boolean(targetMsg?.fromMe ?? false);
            targetExists = true;
            targetExternalIdToUse = targetKey;
          } else if (/^\d+$/.test(targetKey)) {
            // Backend pode receber `targetKey` como id interno (quando message.externalId é null).
            // Se isso acontecer, tenta mapear id interno -> externalId para enviar reação corretamente.
            const targetMsgById = await messageRepo.findOne({
              where: {
                conversation: { id: conversationId },
                id: Number(targetKey),
              },
            });
            targetFromMe = Boolean(targetMsgById?.fromMe ?? false);
            targetExists = Boolean(targetMsgById);
            if (targetMsgById?.externalId) {
              targetExternalIdToUse = targetMsgById.externalId;
            }
          }
        } catch {
          // ignore, fallback false
        }

        // Se ainda não temos externalId real, a reação pode falhar no WhatsMiau.
        // Evitamos enviar um identificador inválido em silêncio demais.
        if (!targetExternalIdToUse) {
          console.warn('[REACTION_SEND_DEBUG] missing externalId after mapping', {
            conversationId,
            targetKey,
          });
          return message;
        }

        const payload = {
          key: {
            remoteJid,
            fromMe: targetFromMe,
            // Alguns fluxos do WhatsMiau usam `id`, outros `stanzaId`.
            // Para compatibilidade, enviamos ambos.
            id: targetExternalIdToUse as string,
            stanzaId: targetExternalIdToUse as string,
          },
          reaction: emoji,
        };

        if (this.reactionSendDebugCount < 10) {
          this.reactionSendDebugCount += 1;
          console.warn('[REACTION_SEND_DEBUG]', {
            conversationId,
            targetKey,
            targetExternalIdToUse,
            emoji,
            targetExists,
            targetFromMe,
            instanceIdToUse,
          });
        }

        const res = await fetch(
          `${this.getWhatsMiauBaseUrl()}/v1/message/sendReaction/${instanceIdToUse}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...this.getWhatsMiauHeaders(),
            },
            body: JSON.stringify(payload),
          },
        );

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          console.error('WhatsMiau sendReaction failed', {
            status: res.status,
            instanceId: instanceIdToUse,
            phone: conversation.contact.phone,
            targetKey,
            errText,
          });
        }
      } catch (error) {
        console.error('Failed to sendReaction via WhatsMiau:', error);
      }
    }

    return message;
  }

  @Get('qr/:instanceId')
  async getQrCode(@Param('instanceId') instanceId: string) {
    const idSeg = encodeURIComponent(String(instanceId || '').trim());
    const response = await fetch(`${this.getWhatsMiauBaseUrl()}/v1/instance/connect/${idSeg}/image`, {
      headers: this.getWhatsMiauHeaders(),
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error('WhatsMiau QR image failed', {
        instanceId,
        status: response.status,
        body: errText.slice(0, 800),
      });
      throw new BadGatewayException({
        message: 'Failed to fetch QR from WhatsMiau',
        upstreamStatus: response.status,
        hint:
          response.status === 401 || response.status === 403
            ? 'Verifique WHATS_MIAU_API_KEY no .env (deve ser igual à API_KEY do WhatsMiau).'
            : 'Confirme WHATS_MIAU_BASE_URL e se o serviço WhatsMiau está no ar.',
        detail: errText.slice(0, 400),
      });
    }

    const buffer = await response.arrayBuffer();
    return new StreamableFile(Buffer.from(buffer));
  }

  @Get('status/:instanceId')
  async getConnectionStatus(@Param('instanceId') instanceId: string) {
    return this.chatService.fetchWhatsMiauConnectionStateAndPersistLocal(instanceId);
  }

  @Post('disconnect/:instanceId')
  async disconnect(@Param('instanceId') instanceId: string) {
    try {
      const idSeg = encodeURIComponent(String(instanceId || '').trim());
      await fetch(`${this.getWhatsMiauBaseUrl()}/v1/instance/logout/${idSeg}`, {
        method: 'DELETE',
        headers: this.getWhatsMiauHeaders(),
      });
      return { success: true };
    } catch (error) {
      return { success: false };
    }
  }

  @Get('contacts')
  async getContacts() {
    return this.chatService.findAllContacts();
  }

  @Get('contacts/:contactId/conversations')
  async listConversationsForContact(@Param('contactId', ParseIntPipe) contactId: number) {
    return this.chatService.findConversationsForContact(contactId);
  }

  @Get('contacts/:id')
  async getContactByIdRoute(@Param('id', ParseIntPipe) id: number) {
    return this.chatService.getContactById(id);
  }

  /** Busca novamente a foto no WhatsMiau e atualiza o contato (útil se a URL expirou). */
  @Post('contacts/:id/refresh-profile-pic')
  async refreshContactProfilePic(
    @Param('id') id: string,
    @Body() body?: { instanceId?: string },
  ) {
    const n = Number(id);
    if (!Number.isFinite(n)) throw new BadRequestException('Invalid id');
    const contact = await this.chatService.refreshContactProfilePic(n, body?.instanceId);
    if (!contact) throw new BadRequestException('Contact not found');
    return contact;
  }

  /**
   * Dev: injeta URL de imagem de teste (`FRONTEND_PUBLIC_URL/cliente/foto_teste.jpg`) em `profilePicUrl`.
   * Bloqueado em produção, salvo `ENABLE_DEV_CONTACT_TOOLS=true`.
   */
  @Post('dev/contacts/:id/test-profile-pic')
  async devInjectTestProfilePic(
    @Param('id') id: string,
    @Body() body?: { imageUrl?: string },
  ) {
    if (process.env.NODE_ENV === 'production' && process.env.ENABLE_DEV_CONTACT_TOOLS !== 'true') {
      throw new BadRequestException('Disponível apenas em desenvolvimento');
    }
    const n = Number(id);
    if (!Number.isFinite(n)) throw new BadRequestException('Invalid id');
    const contact = await this.chatService.injectDevTestProfilePic(n, body?.imageUrl);
    if (!contact) throw new BadRequestException('Contact not found');
    return contact;
  }

  @Post('contacts')
  async createContact(
    @Body()
    body: {
      name: string;
      phone: string;
      email?: string;
      instagram?: string;
      notesInternal?: string;
    },
  ) {
    const name = (body?.name || '').trim();
    const phone = (body?.phone || '').trim();
    const email = (body?.email || '').trim();
    const instagram = (body?.instagram || '').trim();
    const notesInternal = (body?.notesInternal || '').trim();

    if (!name) throw new BadRequestException('Missing contact name');
    if (!phone) throw new BadRequestException('Missing contact phone');

    return this.chatService.createContact(name, phone, {
      email: email || undefined,
      instagram: instagram || undefined,
      notesInternal: notesInternal || undefined,
    });
  }

  @Put('contacts/:id')
  async updateContact(
    @Param('id') id: string,
    @Body() body: { name?: string; phone?: string; email?: string; instagram?: string; notesInternal?: string; tags?: { text: string; color: string }[] },
  ) {
    const n = Number(id);
    if (!Number.isFinite(n)) throw new BadRequestException('Invalid id');
    return this.chatService.updateContact(n, body);
  }

  @Delete('contacts/:id')
  async deleteContact(@Param('id') id: string) {
    const n = Number(id);
    if (!Number.isFinite(n)) throw new BadRequestException('Invalid id');
    return this.chatService.deleteContact(n);
  }

  @Post('contacts/bulk-delete')
  async bulkDeleteContacts(@Body() body: { ids?: number[] }) {
    return this.chatService.bulkDeleteContacts(Array.isArray(body?.ids) ? body.ids : []);
  }

  @Get('webhook/whatsapp')
  async verifyWebhook() {
    return { status: 'success', message: 'Webhook endpoint is active and listening.' };
  }

  @Get('my-photo/:instanceId')
  async getMyPhoto(@Param('instanceId') instanceId: string) {
    try {
      const res = await fetch(`${this.getWhatsMiauBaseUrl()}/v1/chat/profilePic/${instanceId}`, {
        headers: this.getWhatsMiauHeaders(),
      });
      if (!res.ok) return { url: null };
      const data = await res.json();
      return { url: data.url || null, jid: data.jid || null };
    } catch {
      return { url: null };
    }
  }

  @Post('webhook/whatsapp')
  async handleWebhook(
    @Body() payload: any,
    @Headers() headers: Record<string, string>,
  ) {
    console.log('--- [DEBUG_RAW_PAYLOAD] ---');
    console.log(JSON.stringify(payload, null, 2));
    console.log('---------------------------');

    const expectedApiKey =
      this.configService.get<string>('WEBHOOK_API_KEY') || undefined;

    // O WhatsMiau/Go pode mandar o header com nomes diferentes (case e/ou variações).
    const rawWebhookApiKey =
      headers['apikey'] ??
      headers['apiKey'] ??
      headers['APIKEY'] ??
      headers['webhook-api-key'] ??
      headers['x-api-key'] ??
      headers['x_api_key'] ??
      headers['authorization'];

    const normalizeKey = (v: any): string | undefined => {
      if (typeof v !== 'string') return undefined;
      const trimmed = v.trim();
      if (!trimmed) return undefined;
      // Caso venha no formato "Bearer <key>"
      if (/^bearer\s+/i.test(trimmed)) return trimmed.replace(/^bearer\s+/i, '');
      return trimmed;
    };

    const webhookApiKey = normalizeKey(rawWebhookApiKey);
    const expectedKeyNormalized = normalizeKey(expectedApiKey);
    const webhookAuthDisabled =
      String(this.configService.get<string>('WEBHOOK_DISABLE_AUTH') ?? '')
        .trim()
        .toLowerCase() === 'true' ||
      String(process.env.WEBHOOK_DISABLE_AUTH ?? '')
        .trim()
        .toLowerCase() === 'true';

    if (!webhookAuthDisabled && expectedKeyNormalized && webhookApiKey !== expectedKeyNormalized) {
      // Se a chave não veio (header ausente), alguns setups do provedor podem não
      // mandar o header mesmo estando configurado. Para não "sumir" as mensagens,
      // permitimos o request quando a chave está ausente e mantemos o bloqueio
      // quando a chave é enviada mas não confere.
      if (webhookApiKey == null || String(webhookApiKey).trim() === '') {
        console.warn('[WEBHOOK_AUTH_DEBUG]', {
          expectedApiKeyPresent: true,
          receivedApiKeyPresent: false,
          note: 'Allowing webhook without api key header',
        });
      } else {
      if (this.webhookAuthDebugCount < 10) {
        this.webhookAuthDebugCount += 1;
        console.error('[WEBHOOK_AUTH_DEBUG]', {
            expectedApiKeyPresent: !!expectedKeyNormalized,
          receivedApiKeyPresent: webhookApiKey != null,
          receivedApiKeyLen: webhookApiKey ? String(webhookApiKey).length : 0,
          // Só para facilitar: quais headers chegaram no backend
          receivedHeaderKeys: headers ? Object.keys(headers).slice(0, 12) : [],
        });
      }
      throw new UnauthorizedException();
      }
    }

    const instanceId =
      payload?.instance ??
      payload?.instanceId ??
      payload?.instance_name ??
      payload?.instance?.id ??
      payload?.instance?.instanceId ??
      payload?.instance?.instanceName ??
      payload?.data?.instanceId ??
      payload?.data?.instance_name ??
      'main';

    // Normalizamos para aceitar eventos em uppercase (ex: CHATS_UPSERT) ou lowercase (ex: chats.upsert).
    const eventRaw =
      payload?.event ??
      payload?.type ??
      payload?.eventName ??
      payload?.event_name ??
      payload?.data?.event;
    const event = String(eventRaw ?? '')
      .toLowerCase()
      .replace(/_/g, '.');

    const conversationRepository = (this.chatService as any).conversationRepository;

    if (this.webhookDebugCount < 30) {
      this.webhookDebugCount += 1;
      // Evita imprimir payload completo (pode ser grande) e foca no que importa.
      console.log('[WEBHOOK_DEBUG]', {
        eventRaw,
        event,
        instanceId,
        hasData: payload?.data != null,
        dataIsArray: Array.isArray(payload?.data),
        dataKeys: payload?.data && typeof payload?.data === 'object' ? Object.keys(payload.data).slice(0, 8) : undefined,
      });
    }

    const resolveRemoteJid = (x: any): string | null => {
      const remoteJid =
        x?.remoteJid ??
        x?.jid ??
        x?.key?.remoteJid ??
        x?.id ??
        x?.node;
      if (typeof remoteJid === 'string') return remoteJid;
      if (remoteJid?.remoteJid) return String(remoteJid.remoteJid);
      return null;
    };

    const upsertConversationForContact = async (contactId: number) => {
      // Caso exista uma conversa com outro instanceId para o mesmo contato,
      // ajustamos o instanceId ao receber mensagens inbound (isso evita "sumir" da UI).
      const existingForInstance = await conversationRepository.findOne({
        where: {
          contact: { id: contactId },
          instanceId,
        },
      });
      if (existingForInstance) return existingForInstance;

      const allForContact = await conversationRepository.find({
        where: { contact: { id: contactId } },
      });

      if (allForContact.length === 1) {
        await conversationRepository.update(allForContact[0].id, {
          instanceId,
          updatedAt: new Date(),
          lastInteraction: new Date(),
        });
        return conversationRepository.findOne({
          where: { id: allForContact[0].id },
        });
      }

      return this.chatService.findOrCreateConversation(contactId, instanceId);
    };

    try {
      if (event === 'chats.upsert') {
        const chatsRaw = payload?.data;
        const chats = Array.isArray(chatsRaw)
          ? chatsRaw
          : Array.isArray(chatsRaw?.chats)
            ? chatsRaw.chats
            : chatsRaw
              ? [chatsRaw]
              : [];

        for (const chat of chats) {
          const remoteJid =
            resolveRemoteJid(chat) || resolveRemoteJid(chat?.key) || null;
          if (!remoteJid) continue;
          const phone = contactPhoneFromRemoteJid(String(remoteJid));
          if (!phone) continue;

          const name =
            chat?.name ||
            chat?.subject ||
            chat?.pushName ||
            chat?.contactName ||
            phone;
          await this.chatService.upsertContacts(
            [
              {
                ...chat,
                remoteJid: String(remoteJid),
                pushName: name,
                forceName: true,
              },
            ],
            instanceId,
          );
          const contact = await this.chatService.findOrCreateContact(phone, name);
          await upsertConversationForContact(contact.id);
          if (phone.endsWith('@g.us')) {
            if (name && String(name).trim() !== phone) {
              void this.chatService
                .upsertWhatsappGroupMetadata(instanceId, phone, {
                  name: String(name).trim(),
                  avatarUrl: pickProfilePicUrl(chat) ?? null,
                })
                .catch(() => undefined);
            } else {
              void this.chatService
                .tryEnrichGroupMetadataFromRemote(instanceId, phone)
                .catch(() => undefined);
            }
          } else {
            const ppsHint = pickProfilePicUrl(chat);
            void this.chatService
              .fetchAndSaveContactAvatar(phone, instanceId, { profilePicUrlHint: ppsHint })
              .catch(() => undefined);
          }
        }

        return { status: 'success' };
      }

      const isMessagesUpsert =
        event === 'messages.upsert' || event === 'message.upsert' || event === 'messages-upsert';

      if (isMessagesUpsert) {
        let dataRaw: any = payload?.data;
        if (dataRaw == null && payload != null && typeof payload === 'object' && 'message' in payload) {
          dataRaw = payload;
        }
        const messageItem = Array.isArray(dataRaw)
          ? dataRaw[0]
          : Array.isArray(dataRaw?.messages)
            ? dataRaw.messages[0]
            : dataRaw?.message
              ? dataRaw
              : dataRaw;

        const key = {
          ...(typeof (payload as any)?.key === 'object' && (payload as any).key
            ? (payload as any).key
            : {}),
          ...(typeof dataRaw?.key === 'object' && dataRaw.key ? dataRaw.key : {}),
          ...(typeof messageItem?.key === 'object' && messageItem.key ? messageItem.key : {}),
        };
        // Importante:
        // - Para mensagens, `messageItem.id` costuma ser "message/stanza id",
        //   não o "chat id". Se usarmos isso como remoteJid, criamos conversas duplicadas
        //   (especialmente em grupos @g.us).
        // - Então aqui evitamos fallback para `resolveRemoteJid(messageItem)` e preferimos
        //   apenas campos que representam o chat (remoteJid/jid).
        const remoteJid =
          key?.remoteJid ??
          messageItem?.remoteJid ??
          messageItem?.jid ??
          messageItem?.key?.remoteJid ??
          (typeof dataRaw === 'object' && dataRaw ? (dataRaw as any).remoteJid : undefined) ??
          (payload as any)?.remoteJid ??
          null;

        if (!remoteJid) {
          if (this.webhookDebugCount < 30) {
            console.log('[WEBHOOK_DEBUG]', {
              msg: 'missing remoteJid',
              event,
              instanceId,
              dataRawType: typeof dataRaw,
              messageItemKeys: messageItem && typeof messageItem === 'object' ? Object.keys(messageItem).slice(0, 12) : undefined,
            });
          }
          // Sem remoteJid não dá pra mapear contato/conversa.
          return { status: 'ignored', reason: 'missing remoteJid', event };
        }

        const phone = contactPhoneFromRemoteJid(String(remoteJid));
        if (!phone) {
          return { status: 'ignored', reason: 'invalid remoteJid', event };
        }

        const isGroupChat = phone.endsWith('@g.us');
        const isChannel = phone.endsWith('@newsletter');
        const senderPushName =
          messageItem?.pushName ||
          messageItem?.name ||
          payload?.pushName ||
          'WhatsApp Contact';
        const groupTitleRaw =
          (messageItem as any)?.subject ??
          (dataRaw as any)?.subject ??
          (payload as any)?.subject ??
          (messageItem as any)?.groupSubject ??
          null;
        const groupTitle =
          groupTitleRaw != null && String(groupTitleRaw).trim()
            ? String(groupTitleRaw).trim()
            : '';

        const messageObj =
          messageItem?.message ??
          messageItem?.messages?.[0]?.message ??
          messageItem;

        const body =
          messageObj?.conversation ||
          messageObj?.extendedTextMessage?.text ||
          messageObj?.imageMessage?.caption ||
          messageObj?.videoMessage?.caption ||
          messageObj?.documentMessage?.caption ||
          messageObj?.audioMessage?.caption ||
          '';

        // Reações do WhatsApp Web (ex: 👍) podem vir sem `text/conversation` e
        // o payload carrega a informação em `reactionMessage`.
        const reactionEmojiRaw =
          (messageObj as any)?.reactionMessage?.text ??
          (messageObj as any)?.reactionMessage?.emoji ??
          (messageObj as any)?.reactionMessage?.reaction ??
          (messageObj as any)?.reaction?.text ??
          (messageObj as any)?.reaction?.emoji ??
          (messageObj as any)?.reaction?.reaction;

        const reactionTargetIdRaw =
          // Preferimos `stanzaId` porque é o que costuma bater com o identificador
          // usado pelo WhatsApp para anexar reações ao "alvo".
          (messageObj as any)?.reactionMessage?.key?.stanzaId ??
          (messageObj as any)?.reactionMessage?.key?.id ??
          (messageObj as any)?.reactionMessage?.stanzaId ??
          (messageObj as any)?.reaction?.key?.stanzaId ??
          (messageObj as any)?.reaction?.key?.id ??
          (messageObj as any)?.reaction?.key?.stanzaId ??
          (messageObj as any)?.reaction?.stanzaId;

        const reactionEmojiText =
          reactionEmojiRaw != null ? String(reactionEmojiRaw).trim() : '';

        const reactionTargetId =
          reactionTargetIdRaw != null ? String(reactionTargetIdRaw).trim() : '';

        // Se WhatsApp Web já vier com "_reaction_:<id>:<emoji>", preserva.
        const isSyntheticReactionCandidate =
          /^(__reaction__|_reaction_|reaction|eaction):[^:]+:/i.test(
            reactionEmojiText,
          );

        const resolvedBody =
          body ||
          (isSyntheticReactionCandidate
            ? reactionEmojiText
            : reactionTargetId && reactionEmojiText
              ? `_${'reaction'}_:${reactionTargetId}:${reactionEmojiText}`
              : reactionEmojiText) ||
          '';

        const fromMe = Boolean(key?.fromMe ?? messageItem?.fromMe ?? false);
        const timestamp = key?.timestamp
          ? new Date(Number(key.timestamp) * 1000)
          : messageItem?.messageTimestamp
              ? new Date(Number(messageItem.messageTimestamp) * 1000)
              : new Date();

        const hasMessageIdentity =
          Boolean((key as any)?.id || (key as any)?.stanzaId) ||
          Boolean(body) ||
          Boolean(messageObj && typeof messageObj === 'object');

        if (hasMessageIdentity) {
          const ppsProfileHint =
            pickProfilePicUrl(messageItem) ??
            pickProfilePicUrl(dataRaw) ??
            pickProfilePicUrl(payload);

          if (this.webhookDebugCount < 30) {
            console.log('[WEBHOOK_DEBUG]', {
              msg: 'messages.upsert resolved',
              event,
              instanceId,
              phone,
              fromMe,
              bodyPreview: body ? String(body).slice(0, 60) : '',
              reactionEmoji: reactionEmojiText || '',
              reactionTargetId: reactionTargetId || '',
              reactionMessagePresent: Boolean(
                (messageObj as any)?.reactionMessage,
              ),
              syntheticReactionCandidate: isSyntheticReactionCandidate,
              hasMessageObj: !!messageObj,
            });
          }
          if (isGroupChat) {
            await this.chatService.upsertContacts(
              [
                {
                  remoteJid: String(remoteJid),
                  pushName: groupTitle || undefined,
                  forceName: Boolean(groupTitle),
                  profilePicUrl: ppsProfileHint,
                },
              ],
              instanceId,
            );
            if (groupTitle) {
              void this.chatService
                .upsertWhatsappGroupMetadata(instanceId, phone, {
                  name: groupTitle,
                  avatarUrl: ppsProfileHint ?? null,
                })
                .catch(() => undefined);
            } else {
              void this.chatService
                .tryEnrichGroupMetadataFromRemote(instanceId, phone)
                .catch(() => undefined);
            }
          } else {
            await this.chatService.upsertContacts(
              [
                {
                  remoteJid: String(remoteJid),
                  pushName: fromMe ? undefined : senderPushName,
                  forceName: !fromMe,
                  profilePicUrl: ppsProfileHint,
                },
              ],
              instanceId,
            );
          }

          const groupDisplayName = groupTitle ? groupTitle : 'Grupo sem nome';
          const channelDisplayName = groupTitle || senderPushName || 'Canal sem nome';

          const contactName = isGroupChat
            ? groupDisplayName
            : isChannel
              ? channelDisplayName
              : (fromMe ? phone : senderPushName);

          const contact = await this.chatService.findOrCreateContact(phone, contactName);

          if (!isGroupChat && !isChannel) {
            if (!fromMe) {
              const pn = String(senderPushName || '').trim();
              if (pn) {
                void this.chatService
                  .enrichContactDisplayNameFromPushName(phone, pn)
                  .catch(() => undefined);
              }
            }
            void this.chatService
              .fetchAndSaveContactAvatar(phone, instanceId, {
                profilePicUrlHint: ppsProfileHint,
              })
              .catch(() => undefined);
          }

          const conversation = await upsertConversationForContact(contact.id);
          if (!conversation) {
            return {
              status: 'ignored',
              reason: 'conversation not resolved',
              event,
            };
          }

          let withinBusinessHours = true;
          try {
            withinBusinessHours =
              await this.businessHoursService.isWithinBusinessHoursForInstance(instanceId);
          } catch (e) {
            console.warn('[BusinessHours] check failed, assuming open', e);
            withinBusinessHours = true;
          }

          const participantMeta =
            isGroupChat && !fromMe
              ? {
                  participantJid: key?.participant
                    ? String(key.participant).trim().toLowerCase()
                    : undefined,
                  participantPushName:
                    messageItem?.pushName || messageItem?.name || undefined,
                }
              : undefined;

          /** Resposta a lista CSAT (ListResponseMessage) — não grava no chat do atendente. */
          const listResp = (messageObj as any)?.listResponseMessage;
          const selectedCsatRow =
            listResp?.singleSelectReply?.selectedRowId ??
            listResp?.singleSelectReply?.selectedRowID ??
            '';
          if (
            !isGroupChat &&
            !isChannel &&
            !fromMe &&
            selectedCsatRow &&
            String(selectedCsatRow).toLowerCase().startsWith('csat_')
          ) {
            const m = String(selectedCsatRow).match(/^csat_(\d+)$/i);
            const score = m ? parseInt(m[1], 10) : NaN;
            if (Number.isFinite(score) && score >= 1 && score <= 5) {
              await this.chatService.handleCsatListResponse({
                conversationId: conversation.id,
                instanceId,
                contactPhone: phone,
                score,
              });
              return { status: 'success', csat: 'handled' };
            }
          }

          if (!isGroupChat && !isChannel && !fromMe) {
            const prev = String(resolvedBody || '').trim();
            const isStructuredReaction =
              /(?:__reaction__|_reaction_|reaction|eaction)\s*[:：]\s*[^:：\s]+\s*[:：]\s*.+/i.test(
                prev,
              );
            if (!isStructuredReaction && withinBusinessHours) {
              try {
                await this.chatService.ensureAttendanceForInbound({
                  conversationId: conversation.id,
                  contactId: contact.id,
                  instanceId,
                  inboundMessageTimestamp: timestamp,
                });
              } catch (err) {
                console.error('[ATTENDANCE] ensureAttendanceForInbound failed', err);
              }
            }
          }

          const audioPayload = (messageObj as any)?.audioMessage;
          let webhookMessageOptions:
            | { type?: string; mediaUrl?: string }
            | undefined;
          if (audioPayload && typeof audioPayload === 'object') {
            const candidates = [
              audioPayload.url,
              audioPayload.mediaUrl,
              audioPayload.pttUrl,
              audioPayload.directPath,
            ];
            const urlHit = candidates.find(
              (x) => typeof x === 'string' && /^https?:\/\//i.test(String(x).trim()),
            );
            webhookMessageOptions = {
              type: 'audio',
              ...(urlHit ? { mediaUrl: String(urlHit).trim() } : {}),
            };
          }

          await this.chatService.createMessage(
            conversation.id,
            resolvedBody || 'Mídia enviada',
            fromMe,
            timestamp,
            // Padroniza o externalId para bater com reações:
            // quando existir, use stanzaId; senão, fallback para id.
            (key as any)?.stanzaId ?? key?.id,
            participantMeta?.participantJid || participantMeta?.participantPushName
              ? participantMeta
              : undefined,
            undefined,
            webhookMessageOptions,
          );

          // Debug de mapeamento: reação recebida, verificar se o targetId existe
          // como externalId em alguma mensagem do mesmo conversation.
          if (
            resolvedBody &&
            /^(?:__reaction__|_reaction_|reaction|eaction)\s*[:：]/i.test(String(resolvedBody).trim()) &&
            this.reactionMappingDebugCount < 20
          ) {
            try {
              const raw = String(resolvedBody).trim();
              const m = raw.match(/^(?:__reaction__|_reaction_|reaction|eaction)\s*[:：]\s*([^:：\s]+)\s*[:：]\s*([\s\S]+)$/i);
              const targetId = m?.[1]?.trim();
              if (targetId) {
                const messageRepo = (this.chatService as any).messageRepository;
                const targetExists = await messageRepo.findOne({
                  where: {
                    conversation: { id: conversation.id },
                    externalId: targetId,
                  },
                });
                this.reactionMappingDebugCount += 1;
                console.warn('[REACTION_MAPPING_DEBUG]', {
                  conversationId: conversation.id,
                  reactionBody: raw,
                  parsedTargetId: targetId,
                  targetFound: Boolean(targetExists),
                });
              }
            } catch {
              // ignore debug errors
            }
          }

          const normalizedInbound = String(resolvedBody || '').trim();
          const isReactionLike =
            /(?:__reaction__|_reaction_|reaction|eaction)\s*[:：]\s*[^:：\s]+\s*[:：]\s*.+/i.test(
              normalizedInbound,
            ) ||
            /^[\p{Extended_Pictographic}\u200d\uFE0F\s]+$/u.test(normalizedInbound);
          const isMediaPlaceholder = /m[ií]dia enviada/i.test(normalizedInbound);

          if (
            !isGroupChat &&
            !isChannel &&
            !fromMe &&
            normalizedInbound &&
            !isReactionLike &&
            !isMediaPlaceholder &&
            withinBusinessHours
          ) {
            await this.chatService.runChatbotForIncomingMessage({
              conversationId: conversation.id,
              instanceId,
              inboundText: normalizedInbound,
            });
          }

          if (
            !isGroupChat &&
            !isChannel &&
            !fromMe &&
            !withinBusinessHours &&
            !isReactionLike
          ) {
            void this.chatService
              .trySendBusinessHoursOfflineReply({
                conversationId: conversation.id,
                instanceId,
                contactPhone: phone,
                contactName: String(contact.name ?? '').trim() || 'Cliente',
              })
              .catch(() => undefined);
          }
        }

        return { status: 'success' };
      }
    } catch (err: any) {
      console.error('WhatsMiau webhook handler error', {
        event,
        instanceId,
        err: err?.message || err,
      });
      return { status: 'error', event, instanceId, message: err?.message || String(err) };
    }

    return { status: 'success' };
  }

  /** Rota estática antes de `:id` para não ser capturada como id numérico. */
  @Post('conversations/bulk-delete')
  async bulkDeleteConversations(@Body() body: { ids?: number[] }) {
    return this.chatService.bulkDeleteConversations(Array.isArray(body?.ids) ? body.ids : []);
  }

  @Post('conversations/:id/status')
  async updateStatus(
    @Param('id') id: number,
    @Body() body: { status: string; sendCsat?: boolean; ticketId?: number },
  ) {
    const sendCsat = body?.sendCsat === true;
    return this.chatService.updateConversationStatus(Number(id), body.status, { sendCsat });
  }

  /** Envia lista CSAT nativa (WhatsMiau) para o contato da conversa, sob demanda. */
  @Post('conversations/:id/send-csat')
  async sendCsatList(@Param('id') id: number) {
    return this.chatService.sendCsatListOnDemand(Number(id));
  }

  @Post('conversations/:id/read')
  async markConversationRead(@Param('id') id: number) {
    return this.chatService.markConversationRead(id);
  }

  @Post('conversations/:id/kanban')
  async updateKanban(
    @Param('id') id: number,
    @Body() body: { kanbanStatus: string },
  ) {
    return this.chatService.updateConversationKanbanStatus(id, body.kanbanStatus);
  }

  @Post('conversations/:id/transfer/agent')
  async transferToAgent(@Param('id') id: number, @Body() body: { agentId: number }) {
    return this.chatService.transferToAgent(id, body.agentId);
  }

  @Post('conversations/:id/transfer/team')
  async transferToTeam(@Param('id') id: number, @Body() body: { teamId: number }) {
    return this.chatService.transferToTeam(id, body.teamId);
  }

  @Post('sync/:instanceId')
  async sync(@Param('instanceId') instanceId: string) {
    return this.chatService.syncWithWhatsMiau(instanceId);
  }
}


