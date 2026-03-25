import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { Contact } from './entities/contact.entity';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { User } from './entities/user.entity';
import { Team } from './entities/team.entity';
import { WhatsAppInstance } from './entities/whatsapp-instance.entity';
import { Chatbot } from './entities/chatbot.entity';
import { ChatbotSession } from './entities/chatbot-session.entity';
import { CsatConfig } from './entities/csat-config.entity';
import { CsatRating } from './entities/csat-rating.entity';
import { PanelItem } from './entities/panel-item.entity';
import { PanelItemNote } from './entities/panel-item-note.entity';
import { WhatsappGroup } from './entities/whatsapp-group.entity';
import { Attendance } from './entities/attendance.entity';
import { CrmSettings } from './entities/crm-settings.entity';
import { CompanySettings } from './entities/company-settings.entity';
import { BusinessHour } from './entities/business-hour.entity';
import { MessageTemplate } from './entities/message-template.entity';
import { ScheduledMessage } from './entities/scheduled-message.entity';
import { Channel } from './entities/channel.entity';
import { ShopeeStore } from './entities/shopee-store.entity';
import { ShopeeOrder } from './entities/shopee-order.entity';
import { PanelService } from './panel.service';
import { ChannelsService } from './channels.service';
import { ChannelsController } from './channels.controller';
import { PanelController } from './panel.controller';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';
import { AuthModule } from './auth/auth.module';
import { MetricsService } from './metrics.service';
import { MetricsController } from './metrics.controller';
import { AIService } from './ai.service';
import { ShopeeController } from './shopee/shopee.controller';
import { ShopeeService } from './shopee/shopee.service';
import { ShopeeAutomationService } from './shopee/shopee-automation.service';
import { SettingsController } from './settings/settings.controller';
import { BusinessHoursService } from './settings/business-hours.service';
import { GeneralSettingsService } from './settings/general-settings.service';
import { ReportsController } from './reports/reports.controller';
import { ReportsService } from './reports/reports.service';
import { ScheduledMessagesWorker } from './scheduled-messages.worker';
import { AvatarSyncWorker } from './avatar-sync.worker';
import { AvatarStorageService } from './avatar-storage.service';
import { UserTeamsBackfillService } from './user-teams-backfill.service';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { ContactsModule } from './contacts/contacts.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ContactsModule,
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        const entities = [
          Contact,
          Conversation,
          Message,
          User,
          Team,
          WhatsAppInstance,
          Chatbot,
          ChatbotSession,
          CsatConfig,
          CsatRating,
          PanelItem,
          PanelItemNote,
          WhatsappGroup,
          Attendance,
          CrmSettings,
          CompanySettings,
          MessageTemplate,
          Channel,
          ShopeeStore,
          ShopeeOrder,
          BusinessHour,
          ScheduledMessage,
        ];
        const synchronize = (process.env.TYPEORM_SYNCHRONIZE ?? 'true') === 'true';

        const dbType = (process.env.DB_TYPE ?? 'sqlite').toLowerCase();

        if (dbType === 'postgres') {
          const host = process.env.DB_HOST;
          const port = Number(process.env.DB_PORT ?? '5432');
          const username = process.env.DB_USERNAME;
          const password = process.env.DB_PASSWORD;
          const database = process.env.DB_DATABASE;

          if (!host) throw new Error('Missing env: DB_HOST');
          if (!username) throw new Error('Missing env: DB_USERNAME');
          if (!password) throw new Error('Missing env: DB_PASSWORD');
          if (!database) throw new Error('Missing env: DB_DATABASE');

          return {
            type: 'postgres' as const,
            host,
            port,
            username,
            password,
            database,
            entities,
            synchronize, // dev only
          };
        }

        const sqlitePath = process.env.SQLITE_PATH ?? 'database.sqlite';
        return {
          type: 'sqlite' as const,
          database: sqlitePath,
          entities,
          synchronize, // dev only
        };
      },
    }),
    TypeOrmModule.forFeature([
      Contact,
      Conversation,
      Message,
      User,
      Team,
      WhatsAppInstance,
      Chatbot,
      ChatbotSession,
      CsatConfig,
      CsatRating,
      PanelItem,
      PanelItemNote,
      WhatsappGroup,
      Attendance,
      CrmSettings,
      CompanySettings,
      MessageTemplate,
      Channel,
      ShopeeStore,
      ShopeeOrder,
      BusinessHour,
      ScheduledMessage,
    ]),
    AuthModule,
  ],
  controllers: [
    AppController,
    ChatController,
    MetricsController,
    PanelController,
    ChannelsController,
    ShopeeController,
    SettingsController,
    ReportsController,
    DashboardController,
  ],
  providers: [
    AppService,
    ChatService,
    AvatarStorageService,
    ChatGateway,
    MetricsService,
    AIService,
    PanelService,
    ChannelsService,
    ShopeeService,
    ShopeeAutomationService,
    BusinessHoursService,
    GeneralSettingsService,
    ReportsService,
    ScheduledMessagesWorker,
    AvatarSyncWorker,
    UserTeamsBackfillService,
    DashboardService,
  ],
})
export class AppModule {}
