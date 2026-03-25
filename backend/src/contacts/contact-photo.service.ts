import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ModuleRef } from '@nestjs/core';
import { Contact } from '../entities/contact.entity';
import { S3Service } from '../storage/s3.service';
import { ChatGateway } from '../chat.gateway';

/**
 * Busca URL em GET `/profile-picture?phone=` (WhatsMiau), baixa a imagem e grava em MinIO `contacts/{digits}.jpg`.
 */
@Injectable()
export class ContactPhotoService {
  private readonly logger = new Logger(ContactPhotoService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly s3Service: S3Service,
    @InjectRepository(Contact)
    private readonly contactRepository: Repository<Contact>,
    private readonly moduleRef: ModuleRef,
  ) {}

  private bucket(): string {
    return (
      this.configService.get<string>('S3_BUCKET')?.trim() ||
      this.configService.get<string>('MINIO_BUCKET')?.trim() ||
      'neocrm'
    );
  }

  /** Base pública (conector / browser) sem barra final. */
  connectorPublicBaseUrl(): string {
    const configured =
      this.configService.get<string>('S3_CONNECTOR_PUBLIC_BASE_URL')?.trim() ||
      this.configService.get<string>('S3_PUBLIC_BASE_URL')?.trim() ||
      this.configService.get<string>('MINIO_PUBLIC_URL')?.trim() ||
      '';
    const b = this.bucket();
    return (configured || `http://localhost:9000/${b}`).replace(/\/+$/, '');
  }

  /**
   * GET {WHATS_MIAU_BASE_URL}/profile-picture?phone=5511...
   * Resposta esperada: `[{ "link": "https://..." }]` ou objeto com `link`.
   */
  async fetchProfilePictureLinkFromWhatsMiau(phoneDigits: string): Promise<string | null> {
    const base = this.configService.get<string>('WHATS_MIAU_BASE_URL')?.trim()?.replace(/\/+$/, '');
    if (!base) {
      this.logger.warn('WHATS_MIAU_BASE_URL não definido');
      return null;
    }
    const apiKey = this.configService.get<string>('WHATS_MIAU_API_KEY')?.trim();
    const url = `${base}/profile-picture?phone=${encodeURIComponent(phoneDigits)}`;
    const headers: Record<string, string> = {};
    if (apiKey) headers.apikey = apiKey;

    const timeoutMs = Math.min(120_000, Math.max(5_000, parseInt(process.env.CONTACT_PHOTO_FETCH_TIMEOUT_MS || '45000', 10) || 45_000));
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) {
      this.logger.debug(`WhatsMiau profile-picture ${res.status} phone=${phoneDigits}`);
      return null;
    }

    const data = (await res.json()) as unknown;
    if (Array.isArray(data) && data.length > 0) {
      const link = (data[0] as { link?: string })?.link;
      if (typeof link === 'string' && /^https?:\/\//i.test(link.trim())) return link.trim();
    }
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const link = (data as { link?: string }).link;
      if (typeof link === 'string' && /^https?:\/\//i.test(link.trim())) return link.trim();
    }
    return null;
  }

  async downloadImageFromUrl(imageUrl: string): Promise<{ buffer: Buffer; contentType: string }> {
    const timeoutMs = Math.min(120_000, Math.max(5_000, parseInt(process.env.CONTACT_PHOTO_DOWNLOAD_TIMEOUT_MS || '60000', 10) || 60_000));
    const res = await fetch(imageUrl, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) {
      throw new Error(`Download imagem HTTP ${res.status}`);
    }
    const rawCt = res.headers.get('content-type');
    const contentType =
      rawCt?.split(';')[0]?.trim() && rawCt.startsWith('image/')
        ? rawCt.split(';')[0]!.trim()
        : 'image/jpeg';
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length < 32) {
      throw new Error('Imagem muito pequena ou vazia');
    }
    return { buffer, contentType };
  }

  private emitContactPatch(contact: Contact, profilePicUrl: string): void {
    try {
      const gateway = this.moduleRef.get(ChatGateway, { strict: false });
      gateway?.emitContactUpdated({
        contactId: contact.id,
        profilePicUrl,
        name: contact.name,
      });
    } catch {
      /* ChatGateway pode não estar disponível em alguns testes */
    }
  }

  /**
   * Baixa foto via WhatsMiau, envia para `contacts/{digits}.jpg`, atualiza `imgUrl` e alinha `profilePicUrl` para o CRM.
   * @returns true se persistiu nova URL no MinIO
   */
  async syncContactProfilePhoto(contact: Contact): Promise<boolean> {
    const digits = String(contact.phone || '').replace(/\D/g, '');
    if (!digits) {
      this.logger.warn(`Contato id=${contact.id}: telefone vazio`);
      return false;
    }
    if (String(contact.phone || '').includes('@')) {
      this.logger.debug(`Ignorado grupo/canal: ${contact.phone}`);
      return false;
    }
    if (!this.s3Service.isEnabled()) {
      this.logger.warn('MinIO/S3 não configurado — sync de foto ignorado');
      return false;
    }

    const link = await this.fetchProfilePictureLinkFromWhatsMiau(digits);
    if (!link) {
      return false;
    }

    const { buffer, contentType } = await this.downloadImageFromUrl(link);
    const key = `contacts/${digits}.jpg`;
    const bucket = this.bucket();
    await this.s3Service.uploadBuffer(bucket, key, buffer, contentType);

    const publicUrl = `${this.connectorPublicBaseUrl()}/${key}`;
    contact.imgUrl = publicUrl;
    contact.profilePicUrl = publicUrl;
    contact.lastAvatarUpdate = new Date();
    await this.contactRepository.save(contact);

    this.emitContactPatch(contact, publicUrl);
    return true;
  }
}
