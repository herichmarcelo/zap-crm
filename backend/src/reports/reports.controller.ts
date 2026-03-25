import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  /**
   * Indicadores do dashboard (balanço de tickets / atendimentos).
   * Query: startDate, endDate (YYYY-MM-DD), teamId (opcional).
   */
  @Get('indicators')
  async indicators(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('teamId') teamId?: string,
  ) {
    return this.reportsService.getIndicators({
      startDate,
      endDate,
      teamId,
    });
  }
}
