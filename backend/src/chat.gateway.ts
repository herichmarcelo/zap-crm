import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { forwardRef, Inject } from '@nestjs/common';
import { ChatService } from './chat.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(
    @Inject(forwardRef(() => ChatService))
    private readonly chatService: ChatService,
  ) {}

  handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('joinRoom')
  handleJoinRoom(client: Socket, room: string) {
    client.join(room);
    console.log(`Client ${client.id} joined room ${room}`);
  }

  /**
   * Cliente: a imagem da URL expirou (onError). Força nova busca no conector.
   */
  @SubscribeMessage('requestAvatarRefresh')
  async handleRequestAvatarRefresh(client: Socket, payload: { contactId?: number }) {
    const id = Number(payload?.contactId);
    if (!Number.isFinite(id) || id <= 0) return { ok: false };
    try {
      await this.chatService.refreshContactProfilePic(id);
      return { ok: true };
    } catch (e) {
      console.warn('[requestAvatarRefresh]', e);
      return { ok: false };
    }
  }

  sendMessage(room: string, message: any, conversationId: number) {
    const payload = { ...message, conversationId };
    this.server.to(room).emit('newMessage', payload);
    this.server.emit('newMessage', payload); // Global broadcast for sidebar updates
  }

  emitNewConversation(conversation: any) {
    this.server.emit('newConversation', conversation);
  }

  /** Protocolo / aceite / campos da conversa atualizados — sidebar e chat. */
  emitConversationUpdated(conversation: any) {
    this.server.emit('conversationUpdated', conversation);
  }

  private withProfilePicCacheBust(url: string | undefined): string | undefined {
    if (typeof url !== 'string') return url;
    const base = url.trim().split('?')[0];
    if (base.startsWith('/cliente/') || base.includes('/avatares/')) {
      return `${base}?v=${Date.now()}`;
    }
    return url;
  }

  private emitContactPatchToClients(payload: {
    contactId: number;
    profilePicUrl?: string;
    name?: string;
    tags?: { text: string; color: string }[];
  }) {
    const out = { ...payload, profilePicUrl: this.withProfilePicCacheBust(payload.profilePicUrl) };
    this.server.emit('contactUpdated', out);
    this.server.emit('contactProfileUpdated', out);
  }

  /** Enriquecimento automático / edição: nome + foto (MinIO ou local) em tempo real. */
  emitContactUpdated(payload: {
    contactId: number;
    profilePicUrl?: string;
    name?: string;
    tags?: { text: string; color: string }[];
  }) {
    this.emitContactPatchToClients(payload);
  }

  /** Alias legado — mesmo payload que `contactUpdated`. */
  emitContactProfileUpdated(payload: {
    contactId: number;
    profilePicUrl?: string;
    name?: string;
    tags?: { text: string; color: string }[];
  }) {
    this.emitContactPatchToClients(payload);
  }

  /** Lista de modelos de mensagem alterada — clientes atualizam a tela de modelos. */
  emitMessageTemplatesUpdated() {
    this.server.emit('messageTemplatesUpdated', { at: new Date().toISOString() });
  }

  emitScheduledMessagesUpdated(payload: { contactId: number }) {
    this.server.emit('scheduledMessagesUpdated', payload);
  }

  emitKanbanStatusUpdated(payload: { id: number; kanbanStatus: string }) {
    this.server.emit('kanbanStatusUpdated', payload);
  }

  emitConversationsRemoved(conversationIds: number[]) {
    if (!conversationIds.length) return;
    this.server.emit('conversationsRemoved', { conversationIds });
  }

  emitContactsRemoved(contactIds: number[]) {
    if (!contactIds.length) return;
    this.server.emit('contactsRemoved', { contactIds });
  }
}
