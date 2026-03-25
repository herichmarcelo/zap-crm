import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ShopeeOrder } from '../entities/shopee-order.entity';
import { Contact } from '../entities/contact.entity';
import { PanelService } from '../panel.service';
import { DEFAULT_PHASE_KEY } from '../panel-phases.constants';

/**
 * PASSO 4: ao persistir um pedido Shopee, cria contato + card no funil (panel_item).
 */
@Injectable()
export class ShopeeAutomationService {
  private readonly logger = new Logger(ShopeeAutomationService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly panelService: PanelService,
    @InjectRepository(Contact)
    private readonly contactRepository: Repository<Contact>,
    @InjectRepository(ShopeeOrder)
    private readonly shopeeOrderRepository: Repository<ShopeeOrder>,
  ) {}

  /** Telefone sintético único por pedido (Contact exige phone único). */
  private phoneForOrder(orderSn: string): string {
    return `shopee:order:${orderSn}`;
  }

  async linkOrderToPanel(order: ShopeeOrder): Promise<void> {
    if (order.panelItem?.id) return;

    const panelId =
      String(this.config.get('SHOPEE_DEFAULT_PANEL_ID') ?? '').trim() || 'funil-comercial';

    const phone = this.phoneForOrder(order.orderSn);
    let contact = await this.contactRepository.findOne({ where: { phone } });
    if (!contact) {
      const name =
        String(order.customerName ?? '').trim() || `Cliente Shopee ${order.orderSn}`;
      contact = await this.contactRepository.save(
        this.contactRepository.create({
          phone,
          name,
        }),
      );
    }

    const value = Number(order.totalAmount);
    const safeValue = Number.isFinite(value) ? value : 0;

    const created = await this.panelService.create({
      title: `Pedido Shopee: ${order.orderSn}`,
      contactId: contact.id,
      value: safeValue,
      panelId,
      phaseKey: DEFAULT_PHASE_KEY,
      description: `Status: ${order.orderStatus}. Importação Shopee.`,
    });

    const panelItemId = (created as { id: number }).id;
    const row = await this.shopeeOrderRepository.findOne({
      where: { orderSn: order.orderSn },
    });
    if (row) {
      row.panelItem = { id: panelItemId } as any;
      await this.shopeeOrderRepository.save(row);
    }

    this.logger.log(
      `Shopee order ${order.orderSn} vinculado ao panel_item #${panelItemId}`,
    );
  }
}
