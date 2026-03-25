import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export type ShopeeStoreStatus = 'active' | 'expired' | 'disconnected';

@Entity('shopee_stores')
export class ShopeeStore {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'bigint', unique: true, name: 'shop_id' })
  shopId: string;

  /** Nome amigável da loja (API get_shop_info). */
  @Column({ name: 'shop_name', type: 'varchar', length: 500, nullable: true })
  shopName: string | null;

  @Column({ type: 'int', name: 'partner_id' })
  partnerId: number;

  @Column({ type: 'text', nullable: true, name: 'access_token' })
  accessToken: string | null;

  @Column({ type: 'text', nullable: true, name: 'refresh_token' })
  refreshToken: string | null;

  /** Momento em que o access_token deixa de ser válido */
  @Column({ type: 'timestamp', nullable: true, name: 'token_expires_at' })
  tokenExpiresAt: Date | null;

  @Column({ type: 'varchar', length: 32, default: 'active' })
  status: ShopeeStoreStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
