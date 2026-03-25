import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Contact } from '../entities/contact.entity';
import { S3Service } from '../storage/s3.service';
import { ContactsService } from './contacts.service';
import { ContactPhotoService } from './contact-photo.service';
import { ContactPhotoSyncWorker } from './contact-photo-sync.worker';

@Module({
  imports: [TypeOrmModule.forFeature([Contact])],
  providers: [S3Service, ContactsService, ContactPhotoService, ContactPhotoSyncWorker],
  exports: [S3Service, ContactsService, ContactPhotoService],
})
export class ContactsModule {}
