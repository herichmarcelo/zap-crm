import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { Message } from './entities/message.entity';
import { Conversation } from './entities/conversation.entity';
import { Contact } from './entities/contact.entity';

@Injectable()
export class MetricsService {
  constructor(
    @InjectRepository(Message)
    private messageRepository: Repository<Message>,
    @InjectRepository(Conversation)
    private conversationRepository: Repository<Conversation>,
    @InjectRepository(Contact)
    private contactRepository: Repository<Contact>,
  ) {}

  async getStats() {
    const totalContacts = await this.contactRepository.count();
    const activeChats = await this.conversationRepository.count({ where: { status: 'active' } });
    
    // Message volume (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const recentMessages = await this.messageRepository.find({
      where: { timestamp: Between(sevenDaysAgo, new Date()) },
      order: { timestamp: 'ASC' },
    });

    const volumeByDay: Record<string, number> = {};
    recentMessages.forEach(msg => {
      const date = msg.timestamp.toISOString().split('T')[0];
      volumeByDay[date] = (volumeByDay[date] || 0) + 1;
    });

    const chartData = Object.entries(volumeByDay).map(([date, count]) => ({
      date,
      messages: count,
    }));

    return {
      totalContacts,
      activeChats,
      avgResponseTime: '12m', // Placeholder for complex calculation
      conversionRate: '24%', // Placeholder
      chartData,
    };
  }
}
