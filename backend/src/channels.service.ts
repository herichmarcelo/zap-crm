import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Channel } from './entities/channel.entity';

@Injectable()
export class ChannelsService {
  constructor(
    @InjectRepository(Channel)
    private readonly channelRepository: Repository<Channel>,
  ) {}

  maskToken(token: string | null | undefined): string | null {
    if (!token || token.length < 4) return token ? '****' : null;
    return `…${token.slice(-4)}`;
  }

  toPublic(c: Channel) {
    return {
      id: c.id,
      name: c.name,
      channelType: c.channelType,
      botUsername: c.botUsername,
      telegramTokenMasked: this.maskToken(c.telegramToken),
      hasTelegramToken: Boolean(c.telegramToken?.trim()),
      teamId: c.team?.id ?? null,
      whatsappInstanceId: c.whatsappInstance?.id ?? null,
      createdAt: c.createdAt?.toISOString?.() ?? null,
      updatedAt: c.updatedAt?.toISOString?.() ?? null,
    };
  }

  async findAll(): Promise<ReturnType<ChannelsService['toPublic']>[]> {
    const rows = await this.channelRepository.find({
      relations: ['team', 'whatsappInstance'],
      order: { id: 'DESC' },
    });
    return rows.map((c) => this.toPublic(c));
  }

  /**
   * Valida o token com a API do Telegram (getMe).
   */
  async testTelegramToken(tokenRaw: string) {
    const token = String(tokenRaw || '').trim();
    if (!token) throw new BadRequestException('Token obrigatório');

    const url = `https://api.telegram.org/bot${encodeURIComponent(token)}/getMe`;
    const res = await fetch(url);
    const data = (await res.json()) as {
      ok?: boolean;
      result?: { id?: number; username?: string; first_name?: string; is_bot?: boolean };
      description?: string;
    };

    if (!data.ok || !data.result) {
      throw new BadRequestException(
        data.description || 'Token inválido ou bot indisponível',
      );
    }

    return {
      ok: true,
      botId: data.result.id,
      username: data.result.username ? `@${data.result.username}` : null,
      firstName: data.result.first_name ?? null,
    };
  }

  async saveTelegramIntegration(body: { token: string; name?: string; teamId?: number }) {
    const token = String(body.token || '').trim();
    if (!token) throw new BadRequestException('Token obrigatório');

    const me = await this.testTelegramToken(token);

    const row = this.channelRepository.create({
      name: String(body.name || 'Telegram').trim() || 'Telegram',
      channelType: 'telegram',
      telegramToken: token,
      botUsername: me.username,
      team: body.teamId ? ({ id: body.teamId } as any) : null,
    });

    const saved = await this.channelRepository.save(row);
    const full = await this.channelRepository.findOne({
      where: { id: saved.id },
      relations: ['team', 'whatsappInstance'],
    });
    return this.toPublic(full!);
  }
}
