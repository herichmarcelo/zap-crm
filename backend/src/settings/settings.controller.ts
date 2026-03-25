import {
  Body,
  Controller,
  Get,
  Put,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  BusinessHoursService,
  type BusinessHoursPayloadDto,
} from './business-hours.service';
import { GeneralSettingsService, type GeneralSettingsDto } from './general-settings.service';

@Controller('settings')
export class SettingsController {
  constructor(
    private readonly businessHoursService: BusinessHoursService,
    private readonly generalSettingsService: GeneralSettingsService,
  ) {}

  @Get('general')
  @UseGuards(JwtAuthGuard)
  async getGeneral() {
    return this.generalSettingsService.getGeneral();
  }

  @Put('general')
  @UseGuards(JwtAuthGuard)
  async putGeneral(@Body() body: Partial<GeneralSettingsDto>) {
    return this.generalSettingsService.putGeneral(body || {});
  }

  @Get('business-hours')
  @UseGuards(JwtAuthGuard)
  async getBusinessHours() {
    return this.businessHoursService.getFullConfig();
  }

  @Put('business-hours')
  @UseGuards(JwtAuthGuard)
  async putBusinessHours(@Body() body: BusinessHoursPayloadDto) {
    try {
      return await this.businessHoursService.saveFullConfig(body || ({} as any));
    } catch (e: any) {
      throw new BadRequestException(e?.message || String(e));
    }
  }
}
