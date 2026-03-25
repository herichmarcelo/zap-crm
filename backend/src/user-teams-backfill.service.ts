import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

/**
 * Copia vínculos legados `user.teamId` → tabela associativa `users_teams_team`
 * na primeira subida após o deploy N:N (evita perda de dados com synchronize).
 */
@Injectable()
export class UserTeamsBackfillService implements OnModuleInit {
  private readonly logger = new Logger(UserTeamsBackfillService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async onModuleInit(): Promise<void> {
    try {
      const type = this.dataSource.options.type;
      if (type === 'postgres') {
        await this.dataSource.query(`
          INSERT INTO users_teams_team ("userId", "teamId")
          SELECT u.id, u."teamId" FROM "user" u
          WHERE u."teamId" IS NOT NULL
          ON CONFLICT DO NOTHING
        `);
      } else {
        await this.dataSource.query(`
          INSERT OR IGNORE INTO users_teams_team ("userId", "teamId")
          SELECT id, teamId FROM user WHERE teamId IS NOT NULL
        `);
      }
      this.logger.log('Backfill users_teams_team a partir de user.teamId (se houver).');
    } catch (e) {
      this.logger.warn(
        `Backfill users_teams_team ignorado ou já aplicado: ${e instanceof Error ? e.message : e}`,
      );
    }
  }
}
