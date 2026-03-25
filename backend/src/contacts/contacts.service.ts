import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Contact } from '../entities/contact.entity';
import { ContactPhotoService } from './contact-photo.service';

@Injectable()
export class ContactsService {
  constructor(
    @InjectRepository(Contact)
    private readonly contactRepository: Repository<Contact>,
    private readonly contactPhotoService: ContactPhotoService,
  ) {}

  /**
   * Normaliza para dígitos (mesmo padrão da maioria dos contatos no CRM).
   */
  normalizePhone(phone: string): string {
    const d = String(phone || '').replace(/\D/g, '');
    return d || String(phone || '').trim();
  }

  async findOrCreateByPhone(phone: string, name?: string): Promise<Contact> {
    const normalized = this.normalizePhone(phone);
    const displayName = (name != null && String(name).trim() !== '' ? name : normalized).trim();
    let contact = await this.contactRepository.findOne({ where: { phone: normalized } });
    if (!contact) {
      contact = await this.contactRepository.save(
        this.contactRepository.create({
          phone: normalized,
          name: displayName,
        }),
      );
    }
    return contact;
  }

  async findById(id: number): Promise<Contact | null> {
    return this.contactRepository.findOne({ where: { id } });
  }

  async findAll(): Promise<Contact[]> {
    return this.contactRepository.find({ order: { name: 'ASC' } });
  }

  /** Dispara sync de foto (WhatsMiau → MinIO) para um contato. */
  async syncProfilePhotoById(id: number): Promise<boolean> {
    const contact = await this.findById(id);
    if (!contact) return false;
    return this.contactPhotoService.syncContactProfilePhoto(contact);
  }
}
