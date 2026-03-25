import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PutObjectCommand, S3Client, ObjectCannedACL } from '@aws-sdk/client-s3';

/**
 * Cliente S3 genérico (MinIO). Use `uploadBuffer` para gravar bytes em qualquer `bucket/key`.
 */
@Injectable()
export class S3Service {
  private readonly logger = new Logger(S3Service.name);
  private readonly client: S3Client | null;

  constructor(private readonly configService: ConfigService) {
    const endpoint = this.configService.get<string>('S3_ENDPOINT')?.trim() || '';
    const accessKey =
      this.configService.get<string>('S3_ACCESS_KEY')?.trim() ||
      this.configService.get<string>('MINIO_ACCESS_KEY')?.trim() ||
      '';
    const secretKey =
      this.configService.get<string>('S3_SECRET_KEY')?.trim() ||
      this.configService.get<string>('MINIO_SECRET_KEY')?.trim() ||
      '';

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
      this.logger.warn('S3/MinIO desabilitado: defina S3_ENDPOINT, S3_ACCESS_KEY, S3_SECRET_KEY');
    }
  }

  isEnabled(): boolean {
    return this.client != null;
  }

  /**
   * Envia buffer para o bucket. `mimetype` vira `Content-Type` do objeto.
   */
  async uploadBuffer(
    bucket: string,
    key: string,
    buffer: Buffer,
    mimetype: string,
  ): Promise<void> {
    if (!this.client) {
      throw new Error('S3 client não configurado');
    }
    const aclEnv = this.configService.get<string>('S3_OBJECT_ACL')?.trim().toLowerCase();
    let acl: ObjectCannedACL | undefined = 'public-read';
    if (aclEnv === 'none' || aclEnv === 'false' || aclEnv === 'off') acl = undefined;
    else if (aclEnv && aclEnv !== 'public-read') acl = aclEnv as ObjectCannedACL;

    await this.client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        ContentType: mimetype || 'application/octet-stream',
        ...(acl ? { ACL: acl } : {}),
      }),
    );
  }
}
