import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PanelItem } from './entities/panel-item.entity';
import { PanelItemNote } from './entities/panel-item-note.entity';
import { Contact } from './entities/contact.entity';
import { User } from './entities/user.entity';
import { FUNNEL_PHASES, DEFAULT_PHASE_KEY, phaseLabelByKey, type FunnelPhaseKey } from './panel-phases.constants';

export type CreatePanelItemDto = {
  title: string;
  description?: string | null;
  dueDate?: string | null;
  assigneeId?: number | null;
  contactId: number;
  value?: number;
  tags?: { text: string; color: string }[];
  panelId: string;
  phaseKey?: string;
};

export type UpdatePanelItemDto = {
  title?: string;
  description?: string | null;
  dueDate?: string | null;
  assigneeId?: number | null;
  value?: number;
  tags?: { text: string; color: string }[];
  phaseKey?: string;
  panelId?: string;
};

function isValidPhaseKey(key: string): key is FunnelPhaseKey {
  return FUNNEL_PHASES.some((p) => p.key === key);
}

@Injectable()
export class PanelService {
  constructor(
    @InjectRepository(PanelItem)
    private readonly panelItemRepository: Repository<PanelItem>,
    @InjectRepository(PanelItemNote)
    private readonly panelItemNoteRepository: Repository<PanelItemNote>,
    @InjectRepository(Contact)
    private readonly contactRepository: Repository<Contact>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  getPhases() {
    return FUNNEL_PHASES.map((p) => ({ key: p.key, label: p.label, shortLabel: p.shortLabel, order: p.order }));
  }

  private toDto(row: PanelItem) {
    const assignee = row.assignee;
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      dueDate: row.dueDate,
      assigneeId: assignee?.id ?? null,
      assigneeName: assignee?.name ?? null,
      contactId: row.contact?.id,
      value: row.value,
      tags: row.tags ?? [],
      panelId: row.panelId,
      phaseKey: row.phaseKey ?? DEFAULT_PHASE_KEY,
      phaseName: phaseLabelByKey(row.phaseKey),
      createdAt: row.createdAt,
    };
  }

  async create(dto: CreatePanelItemDto) {
    const title = String(dto.title ?? '').trim();
    if (!title) throw new BadRequestException('title is required');

    const contactId = Number(dto.contactId);
    if (!Number.isFinite(contactId) || contactId < 1) {
      throw new BadRequestException('contactId is required');
    }

    const contact = await this.contactRepository.findOne({ where: { id: contactId } });
    if (!contact) throw new NotFoundException('Contact not found');

    const panelId = String(dto.panelId ?? '').trim();
    if (!panelId) throw new BadRequestException('panelId is required');

    let phaseKey = String(dto.phaseKey ?? DEFAULT_PHASE_KEY).trim();
    if (!isValidPhaseKey(phaseKey)) phaseKey = DEFAULT_PHASE_KEY;

    let dueDate: Date | null = null;
    if (dto.dueDate) {
      const d = new Date(dto.dueDate);
      if (!Number.isNaN(d.getTime())) dueDate = d;
    }

    let assignee: User | null = null;
    if (dto.assigneeId != null && dto.assigneeId !== undefined) {
      const aid = Number(dto.assigneeId);
      if (Number.isFinite(aid) && aid > 0) {
        assignee = await this.userRepository.findOne({ where: { id: aid } });
        if (!assignee) throw new NotFoundException('Assignee (user) not found');
      }
    }

    const value = Number(dto.value);
    const safeValue = Number.isFinite(value) ? value : 0;

    const tags = Array.isArray(dto.tags) ? dto.tags : [];

    const row = this.panelItemRepository.create({
      title,
      description: dto.description != null ? String(dto.description) : null,
      dueDate,
      assignee,
      contact,
      value: safeValue,
      tags,
      panelId,
      phaseKey,
    });

    const saved = await this.panelItemRepository.save(row);
    const full = await this.panelItemRepository.findOne({
      where: { id: saved.id },
      relations: ['assignee', 'contact'],
    });
    if (!full) throw new NotFoundException('Panel item not found after create');
    return this.toDto(full);
  }

  async findByContactId(contactId: number) {
    const n = Number(contactId);
    if (!Number.isFinite(n) || n < 1) throw new BadRequestException('Invalid contactId');
    const rows = await this.panelItemRepository.find({
      where: { contact: { id: n } },
      relations: ['assignee', 'contact'],
      order: { createdAt: 'DESC' },
    });
    return rows.map((r) => this.toDto(r));
  }

  async findOne(id: number) {
    const row = await this.panelItemRepository.findOne({
      where: { id },
      relations: ['assignee', 'contact'],
    });
    if (!row) throw new NotFoundException('Panel item not found');
    return this.toDto(row);
  }

  async update(id: number, dto: UpdatePanelItemDto) {
    const row = await this.panelItemRepository.findOne({
      where: { id },
      relations: ['assignee', 'contact'],
    });
    if (!row) throw new NotFoundException('Panel item not found');

    if (dto.title !== undefined) row.title = String(dto.title).trim() || row.title;
    if (dto.description !== undefined) row.description = dto.description != null ? String(dto.description) : null;
    if (dto.value !== undefined) {
      const v = Number(dto.value);
      row.value = Number.isFinite(v) ? v : row.value;
    }
    if (dto.dueDate !== undefined) {
      if (dto.dueDate == null || dto.dueDate === '') row.dueDate = null;
      else {
        const d = new Date(dto.dueDate);
        row.dueDate = Number.isNaN(d.getTime()) ? row.dueDate : d;
      }
    }
    if (dto.tags !== undefined) row.tags = Array.isArray(dto.tags) ? dto.tags : [];
    if (dto.panelId !== undefined) {
      const pid = String(dto.panelId).trim();
      if (pid) row.panelId = pid;
    }
    if (dto.phaseKey !== undefined) {
      const pk = String(dto.phaseKey).trim();
      if (pk && isValidPhaseKey(pk)) row.phaseKey = pk;
    }
    if (dto.assigneeId !== undefined) {
      if (dto.assigneeId == null) {
        row.assignee = null;
      } else {
        const aid = Number(dto.assigneeId);
        if (Number.isFinite(aid) && aid > 0) {
          const u = await this.userRepository.findOne({ where: { id: aid } });
          if (!u) throw new NotFoundException('Assignee not found');
          row.assignee = u;
        } else row.assignee = null;
      }
    }

    await this.panelItemRepository.save(row);
    const full = await this.panelItemRepository.findOne({
      where: { id: row.id },
      relations: ['assignee', 'contact'],
    });
    if (!full) throw new NotFoundException('Panel item not found');
    return this.toDto(full);
  }

  async countByContactId(contactId: number): Promise<number> {
    const n = Number(contactId);
    if (!Number.isFinite(n) || n < 1) return 0;
    return this.panelItemRepository.count({ where: { contact: { id: n } } });
  }

  async listNotes(panelItemId: number) {
    const item = await this.panelItemRepository.findOne({ where: { id: panelItemId } });
    if (!item) throw new NotFoundException('Panel item not found');
    const notes = await this.panelItemNoteRepository.find({
      where: { panelItem: { id: panelItemId } },
      relations: ['author'],
      order: { createdAt: 'DESC' },
    });
    return notes.map((n) => ({
      id: n.id,
      body: n.body,
      authorId: n.author?.id ?? null,
      authorName: n.author?.name ?? null,
      createdAt: n.createdAt,
    }));
  }

  async addNote(panelItemId: number, body: string, authorId?: number) {
    const text = String(body ?? '').trim();
    if (!text) throw new BadRequestException('body is required');

    const item = await this.panelItemRepository.findOne({ where: { id: panelItemId } });
    if (!item) throw new NotFoundException('Panel item not found');

    let author: User | null = null;
    if (authorId != null && Number.isFinite(authorId) && authorId > 0) {
      author = await this.userRepository.findOne({ where: { id: authorId } });
    }

    const note = this.panelItemNoteRepository.create({
      panelItem: item,
      body: text,
      author,
    });
    const saved = await this.panelItemNoteRepository.save(note);
    return {
      id: saved.id,
      body: saved.body,
      authorId: author?.id ?? null,
      authorName: author?.name ?? null,
      createdAt: saved.createdAt,
    };
  }
}
