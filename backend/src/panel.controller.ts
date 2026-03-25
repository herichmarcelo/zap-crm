import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { PanelService } from './panel.service';
import type { CreatePanelItemDto, UpdatePanelItemDto } from './panel.service';

@Controller('panel-items')
export class PanelController {
  constructor(private readonly panelService: PanelService) {}

  /** Definição das fases do funil (para UI). */
  @Get('phases')
  getPhases() {
    return this.panelService.getPhases();
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() body: CreatePanelItemDto) {
    return this.panelService.create(body);
  }

  @Get()
  async list(@Query('contactId') contactId: string) {
    const id = Number(contactId);
    if (!Number.isFinite(id) || id < 1) {
      return [];
    }
    return this.panelService.findByContactId(id);
  }

  @Get('count/:contactId')
  async count(@Param('contactId', ParseIntPipe) contactId: number) {
    const count = await this.panelService.countByContactId(contactId);
    return { count };
  }

  @Get(':id/notes')
  async listNotes(@Param('id', ParseIntPipe) id: number) {
    return this.panelService.listNotes(id);
  }

  @Post(':id/notes')
  @HttpCode(HttpStatus.CREATED)
  async addNote(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { body?: string },
    @Req() req: Request & { user?: { id?: number } },
  ) {
    const authorId = req.user?.id;
    return this.panelService.addNote(id, body?.body ?? '', authorId);
  }

  @Get(':id')
  async getOne(@Param('id', ParseIntPipe) id: number) {
    return this.panelService.findOne(id);
  }

  @Patch(':id')
  async update(@Param('id', ParseIntPipe) id: number, @Body() body: UpdatePanelItemDto) {
    return this.panelService.update(id, body);
  }
}
