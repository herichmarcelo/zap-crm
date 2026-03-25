import {
  Entity,
  PrimaryColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { PanelItem } from './panel-item.entity';

@Entity('shopee_orders')
export class ShopeeOrder {
  @PrimaryColumn({ type: 'varchar', length: 128, name: 'order_sn' })
  orderSn: string;

  @Column({ type: 'decimal', precision: 18, scale: 2, name: 'total_amount' })
  totalAmount: string;

  @Column({ type: 'varchar', length: 64, name: 'order_status' })
  orderStatus: string;

  @Column({ type: 'varchar', length: 500, nullable: true, name: 'customer_name' })
  customerName: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true, name: 'shipping_carrier' })
  shippingCarrier: string | null;

  @ManyToOne(() => PanelItem, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'panel_item_id' })
  panelItem: PanelItem | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
