import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Contact } from '../entities/contact.entity';
import { ContactPhotoService } from './contact-photo.service';

/**
 * A cada 24h (configurável): percorre contatos e atualiza foto via WhatsMiau + MinIO.
 * `CONTACT_PHOTO_CRON` — padrão `0 2 * * *` (02:00).
 */
@Injectable()
export class ContactPhotoSyncWorker {
  private readonly logger = new Logger(ContactPhotoSyncWorker.name);

  constructor(
    @InjectRepository(Contact)
    private readonly contactRepository: Repository<Contact>,
    private readonly contactPhotoService: ContactPhotoService,
  ) {}

  @Cron(process.env.CONTACT_PHOTO_CRON || '0 2 * * *')
  async runDailyContactPhotoSync(): Promise<void> {
    if ((process.env.CONTACT_PHOTO_SYNC_ENABLED || 'true').toLowerCase() === 'false') {
      this.logger.log('CONTACT_PHOTO_SYNC_ENABLED=false — cron ignorado');
      return;
    }

    const contacts = await this.contactRepository.find({ order: { id: 'ASC' } });
    this.logger.log(`Início sync fotos: ${contacts.length} contato(s)`);

    let ok = 0;
    let noop = 0;
    let err = 0;

    for (const c of contacts) {
      try {
        const did = await this.contactPhotoService.syncContactProfilePhoto(c);
        if (did) {
          ok++;
          this.logger.log(`OK id=${c.id} phone=${c.phone}`);
        } else {
          noop++;
          this.logger.debug(`Sem atualização id=${c.id} phone=${c.phone}`);
        }
      } catch (e) {
        err++;
        this.logger.warn(
          `ERRO id=${c.id} phone=${c.phone}: ${e instanceof Error ? e.message : String(e)}`,
        );
      }
    }

    this.logger.log(`Fim sync fotos: ok=${ok} sem_mudança=${noop} erros=${err}`);
  }
}
