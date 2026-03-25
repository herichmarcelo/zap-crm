import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ChannelsService } from './channels.service';
import { JwtAuthGuard } from './auth/jwt-auth.guard';

@Controller('chat/channels')
export class ChannelsController {
  constructor(private readonly channelsService: ChannelsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  async list() {
    return this.channelsService.findAll();
  }

  @Post('telegram/test')
  @UseGuards(JwtAuthGuard)
  async testTelegram(@Body() body: { token?: string }) {
    return this.channelsService.testTelegramToken(String(body?.token ?? ''));
  }

  @Post('telegram')
  @UseGuards(JwtAuthGuard)
  async saveTelegram(
    @Body()
    body: {
      token?: string;
      name?: string;
      teamId?: number;
    },
  ) {
    return this.channelsService.saveTelegramIntegration({
      token: String(body?.token ?? ''),
      name: body?.name,
      teamId: body?.teamId,
    });
  }
}
