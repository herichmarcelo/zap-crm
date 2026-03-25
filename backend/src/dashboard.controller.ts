import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  /**
   * Resumo para a dashboard NeoZap (KPIs, séries, funil, CSAT, cards de atendimento).
   * Query: days = 1 | 7 | 14 | 30 (padrão 30).
   */
  @Get('summary')
  @UseGuards(JwtAuthGuard)
  async summary(@Query('days') daysStr?: string) {
    const parsed = parseInt(String(daysStr ?? '30'), 10);
    const days = Number.isFinite(parsed) ? parsed : 30;
    return this.dashboardService.getSummary(days);
  }
}
