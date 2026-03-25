import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ObjectCannedACL, S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { randomBytes } from 'crypto';

/**
 * Upload de avatares para MinIO (S3-compatible) via `@aws-sdk/lib-storage` (Upload).
 * Variáveis: S3_ENDPOINT, S3_ACCESS_KEY, S3_SECRET_KEY, S3_BUCKET (fallbacks MINIO_*).
 */
@Injectable()
export class AvatarStorageService {
  private readonly logger = new Logger(AvatarStorageService.name);
  private readonly client: S3Client | null;
  private readonly bucket: string;
  /** Base pública sem barra final — URL canônica: `${publicBaseUrl}/avatares/{digits}.jpg` */
  readonly publicBaseUrl: string;
  /**
   * Base para URLs de mídia enviadas ao conector (WhatsMiau em Docker não alcança `localhost` do host).
   * `S3_CONNECTOR_PUBLIC_BASE_URL` ou `MINIO_CONNECTOR_PUBLIC_URL`; senão cai em `publicBaseUrl`.
   */
  private readonly connectorPublicBaseUrl: string;

  constructor(private readonly configService: ConfigService) {
    const endpoint = this.configService.get<string>('S3_ENDPOINT')?.trim() || '';
    const accessKey =
      this.configService.get<string>('S3_ACCESS_KEY')?.trim() ||
      this.configService.get<string>('S3_ACCESS_KEY_ID')?.trim() ||
      this.configService.get<string>('MINIO_ACCESS_KEY')?.trim() ||
      '';
    const secretKey =
      this.configService.get<string>('S3_SECRET_KEY')?.trim() ||
      this.configService.get<string>('S3_SECRET_ACCESS_KEY')?.trim() ||
      this.configService.get<string>('MINIO_SECRET_KEY')?.trim() ||
      '';

    this.bucket =
      this.configService.get<string>('S3_BUCKET')?.trim() ||
      this.configService.get<string>('MINIO_BUCKET')?.trim() ||
      'neocrm';

    const configuredPublic =
      this.configService.get<string>('S3_PUBLIC_BASE_URL')?.trim() ||
      this.configService.get<string>('MINIO_PUBLIC_URL')?.trim() ||
      '';

    this.publicBaseUrl = (configuredPublic || `http://localhost:9000/${this.bucket}`).replace(/\/+$/, '');

    const connectorConfigured =
      this.configService.get<string>('S3_CONNECTOR_PUBLIC_BASE_URL')?.trim() ||
      this.configService.get<string>('MINIO_CONNECTOR_PUBLIC_URL')?.trim() ||
      '';
    this.connectorPublicBaseUrl = (connectorConfigured || this.publicBaseUrl).replace(/\/+$/, '');

    if (endpoint && accessKey && secretKey) {
      const region = this.configService.get<string>('S3_REGION')?.trim() || 'us-east-1';
      const forcePathStyle =
        (this.configService.get<string>('S3_FORCE_PATH_STYLE') ?? 'true').toLowerCase() !== 'false';
      this.client = new S3Client({
        region,
        endpoint,
        credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
        forcePathStyle,
      });
    } else {
      this.client = null;
      this.logger.warn(
        'MinIO desabilitado: defina S3_ENDPOINT, S3_ACCESS_KEY, S3_SECRET_KEY e S3_BUCKET no .env',
      );
    }
  }

  isEnabled(): boolean {
    return this.client != null;
  }

  /** URL persistida no CRM (ex.: http://localhost:9000/neocrm/avatares/5511.jpg). */
  canonicalAvatarUrl(digits: string): string {
    const d = String(digits || '').replace(/\D/g, '');
    if (!d) return '';
    return `${this.publicBaseUrl}/avatares/${d}.jpg`;
  }

  /**
   * Envia Buffer JPEG para `avatares/{digits}.jpg` com Content-Type image/jpeg.
   * Retorna a URL canônica pública em caso de sucesso.
   */
  async uploadAvatarBuffer(digits: string, body: Buffer): Promise<string | undefined> {
    if (!this.client || !digits) return undefined;
    const d = String(digits).replace(/\D/g, '');
    if (!d || body.length < 8) return undefined;

    const key = `avatares/${d}.jpg`;
    const aclEnv = this.configService.get<string>('S3_OBJECT_ACL')?.trim().toLowerCase();
    let acl: ObjectCannedACL | undefined = 'public-read';
    if (aclEnv === 'none' || aclEnv === 'false' || aclEnv === 'off') acl = undefined;
    else if (aclEnv && aclEnv !== 'public-read') acl = aclEnv as ObjectCannedACL;

    try {
      const upload = new Upload({
        client: this.client,
        params: {
          Bucket: this.bucket,
          Key: key,
          Body: body,
          ContentType: 'image/jpeg',
          ...(acl ? { ACL: acl } : {}),
        },
      });
      await upload.done();
      return this.canonicalAvatarUrl(d);
    } catch (e) {
      this.logger.warn(`Upload MinIO falhou (${key}): ${e instanceof Error ? e.message : e}`);
      return undefined;
    }
  }

  /** Extensão sugerida pelo MIME (áudio gravado no navegador costuma ser webm/opus). */
  private extForAudioMime(mime: string): string {
    const m = String(mime || '').toLowerCase();
    if (m.includes('ogg')) return '.ogg';
    if (m.includes('mpeg') || m.includes('mp3')) return '.mp3';
    if (m.includes('mp4') || m.includes('aac') || m.includes('m4a')) return '.m4a';
    if (m.includes('wav')) return '.wav';
    if (m.includes('webm')) return '.webm';
    return '.bin';
  }

  /**
   * Áudio outbound (PTT) em `audio/{timestamp}-{rand}.{ext}` — URL pública para o conector WhatsApp.
   */
  async uploadAudioBuffer(body: Buffer, mimeType: string): Promise<string | undefined> {
    if (!this.client || !body?.length) return undefined;
    const ext = this.extForAudioMime(mimeType);
    const filename = `${Date.now()}-${randomBytes(8).toString('hex')}${ext}`;
    const key = `audio/${filename}`;
    const ct =
      mimeType && typeof mimeType === 'string' && mimeType.includes('/')
        ? mimeType
        : 'application/octet-stream';

    const aclEnv = this.configService.get<string>('S3_OBJECT_ACL')?.trim().toLowerCase();
    let acl: ObjectCannedACL | undefined = 'public-read';
    if (aclEnv === 'none' || aclEnv === 'false' || aclEnv === 'off') acl = undefined;
    else if (aclEnv && aclEnv !== 'public-read') acl = aclEnv as ObjectCannedACL;

    try {
      const upload = new Upload({
        client: this.client,
        params: {
          Bucket: this.bucket,
          Key: key,
          Body: body,
          ContentType: ct,
          ...(acl ? { ACL: acl } : {}),
        },
      });
      await upload.done();
      return `${this.connectorPublicBaseUrl}/audio/${filename}`;
    } catch (e) {
      this.logger.warn(`Upload MinIO áudio falhou (${key}): ${e instanceof Error ? e.message : e}`);
      return undefined;
    }
  }
}
