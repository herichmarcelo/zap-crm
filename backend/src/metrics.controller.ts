import { Controller, Get, UseGuards } from '@nestjs/common';
import { MetricsService } from './metrics.service';
import { JwtAuthGuard } from './auth/jwt-auth.guard';

@Controller('metrics')
export class MetricsController {
  constructor(private metricsService: MetricsService) {}

  @Get()
  // @UseGuards(JwtAuthGuard) // Enable after verifying frontend can send token
  async getStats() {
    return this.metricsService.getStats();
  }
}
