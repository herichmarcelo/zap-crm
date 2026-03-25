import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CrmSettings } from '../entities/crm-settings.entity';
import { ShopeeStore } from '../entities/shopee-store.entity';
import { ShopeeOrder } from '../entities/shopee-order.entity';
import { generateShopeeSignature } from './shopee-signature.util';
import { ShopeeAutomationService } from './shopee-automation.service';

export type ShopeeTokenStatus = 'valid' | 'expiring' | 'expired' | 'unknown';

export type ShopeeConfigResponse = {
  credentialsConfigured: boolean;
  partnerId: number | null;
  partnerKeyConfigured: boolean;
  store: null | {
    shopId: string;
    shopName: string | null;
    status: string;
    tokenExpiresAt: string | null;
    tokenStatus: ShopeeTokenStatus;
  };
};

@Injectable()
export class ShopeeService {
  private readonly logger = new Logger(ShopeeService.name);

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(CrmSettings)
    private readonly crmSettingsRepository: Repository<CrmSettings>,
    @InjectRepository(ShopeeStore)
    private readonly storeRepository: Repository<ShopeeStore>,
    @InjectRepository(ShopeeOrder)
    private readonly orderRepository: Repository<ShopeeOrder>,
    private readonly automation: ShopeeAutomationService,
  ) {}

  private async getCrmSettingsRow(): Promise<CrmSettings | null> {
    const rows = await this.crmSettingsRepository.find({ take: 1 });
    return rows[0] ?? null;
  }

  private async resolvePartnerId(): Promise<number> {
    const row = await this.getCrmSettingsRow();
    const fromDb = row?.shopeePartnerId;
    if (fromDb != null && Number.isFinite(fromDb) && fromDb > 0) return fromDb;
    const v = Number(this.config.get('SHOPEE_PARTNER_ID'));
    if (!Number.isFinite(v) || v <= 0) {
      throw new BadRequestException(
        'Configure Partner ID nas credenciais da integração Shopee ou SHOPEE_PARTNER_ID no .env',
      );
    }
    return v;
  }

  /** Partner Key: CRM (tela) > env */
  private async resolvePartnerKey(): Promise<string> {
    const row = await this.getCrmSettingsRow();
    const fromDb = String(row?.shopeePartnerKey ?? '').trim();
    if (fromDb) return fromDb;
    const k = String(this.config.get('SHOPEE_PARTNER_KEY') ?? '').trim();
    if (!k) {
      throw new BadRequestException(
        'Configure Partner Key nas credenciais da integração Shopee ou SHOPEE_PARTNER_KEY no .env',
      );
    }
    return k;
  }

  /**
   * Salva Partner ID e Partner Key no registro singleton de configurações do CRM.
   */
  async saveCredentials(partnerId: number, partnerKey: string): Promise<void> {
    const pid = Number(partnerId);
    if (!Number.isFinite(pid) || pid <= 0) {
      throw new BadRequestException('Partner ID inválido');
    }
    const pkInput = String(partnerKey ?? '').trim();
    let row = await this.getCrmSettingsRow();
    const existingKey = String(row?.shopeePartnerKey ?? '').trim();
    const envKey = String(this.config.get('SHOPEE_PARTNER_KEY') ?? '').trim();
    const resolvedKey = pkInput || existingKey || envKey;
    if (!resolvedKey) {
      throw new BadRequestException(
        'Partner Key é obrigatório (informe na primeira vez ou defina SHOPEE_PARTNER_KEY no .env)',
      );
    }

    if (!row) {
      row = this.crmSettingsRepository.create({
        protocolGateEnabled: false,
        protocolWelcomeMessageEnabled: true,
        offlineAutoReplyEnabled: false,
        offlineMessage:
          'Olá! No momento estamos em horário de descanso. Responderemos sua mensagem o mais breve possível.',
        telegramIntegrationEnabled: false,
        shopeePartnerId: pid,
        shopeePartnerKey: pkInput || envKey || resolvedKey,
      });
    } else {
      row.shopeePartnerId = pid;
      if (pkInput) row.shopeePartnerKey = pkInput;
    }
    await this.crmSettingsRepository.save(row);
  }

  private tokenStatus(expiresAt: Date | null): ShopeeTokenStatus {
    if (!expiresAt) return 'unknown';
    const t = expiresAt.getTime();
    const now = Date.now();
    if (t <= now) return 'expired';
    const hoursLeft = (t - now) / (3600 * 1000);
    if (hoursLeft < 24) return 'expiring';
    return 'valid';
  }

  /** Estado para a tela (sem expor a chave). */
  async getIntegrationConfig(): Promise<ShopeeConfigResponse> {
    const row = await this.getCrmSettingsRow();
    const envPid = Number(this.config.get('SHOPEE_PARTNER_ID'));
    const envKey = String(this.config.get('SHOPEE_PARTNER_KEY') ?? '').trim();

    const dbPid = row?.shopeePartnerId;
    const dbKey = String(row?.shopeePartnerKey ?? '').trim();

    const partnerId =
      dbPid != null && Number.isFinite(dbPid) && dbPid > 0
        ? dbPid
        : Number.isFinite(envPid) && envPid > 0
          ? envPid
          : null;

    const partnerKeyConfigured = dbKey.length > 0 || envKey.length > 0;
    const credentialsConfigured = partnerId != null && partnerKeyConfigured;

    const storeRow = await this.storeRepository.findOne({
      order: { updatedAt: 'DESC' },
    });

    let store: ShopeeConfigResponse['store'] = null;
    if (storeRow) {
      const tokenExpiresAt = storeRow.tokenExpiresAt
        ? storeRow.tokenExpiresAt.toISOString()
        : null;
      store = {
        shopId: storeRow.shopId,
        shopName: storeRow.shopName,
        status: storeRow.status,
        tokenExpiresAt,
        tokenStatus: this.tokenStatus(storeRow.tokenExpiresAt),
      };
    }

    return {
      credentialsConfigured,
      partnerId,
      partnerKeyConfigured,
      store,
    };
  }

  private getApiHost(): string {
    const sandbox = String(this.config.get('SHOPEE_SANDBOX') ?? '').toLowerCase() === 'true';
    if (sandbox) return 'https://partner.test-stable.shopeemobile.com';
    return String(
      this.config.get('SHOPEE_API_HOST') ?? 'https://partner.shopeemobile.com',
    ).replace(/\/+$/, '');
  }

  private getRedirectUrl(): string {
    const u = String(this.config.get('SHOPEE_REDIRECT_URL') ?? '').trim();
    if (!u) {
      throw new InternalServerErrorException(
        'Configure SHOPEE_REDIRECT_URL (URL de callback registrada na Shopee)',
      );
    }
    return u;
  }

  /**
   * URL oficial para o lojista autorizar a app (OAuth) — API v2.
   * sign = HMAC-SHA256(partner_id + path + timestamp, partner_key) em hex.
   */
  async buildAuthUrl(): Promise<string> {
    const partnerId = await this.resolvePartnerId();
    const partnerKey = await this.resolvePartnerKey();
    const host = this.getApiHost();
    const path = '/api/v2/shop/auth_partner';
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = generateShopeeSignature({
      partnerKey,
      partnerId,
      path,
      timestamp,
    });
    const redirect = encodeURIComponent(this.getRedirectUrl());
    return `${host}${path}?partner_id=${partnerId}&timestamp=${timestamp}&sign=${sign}&redirect=${redirect}`;
  }

  /**
   * Troca `code` por tokens e persiste em shopee_stores.
   */
  async handleOAuthCallback(code: string, shopIdRaw: string): Promise<ShopeeStore> {
    const codeStr = String(code ?? '').trim();
    const shopId = String(shopIdRaw ?? '').trim();
    if (!codeStr) throw new BadRequestException('code é obrigatório');
    if (!shopId) throw new BadRequestException('shop_id é obrigatório');

    const partnerId = await this.resolvePartnerId();
    const partnerKey = await this.resolvePartnerKey();
    const host = this.getApiHost();
    const path = '/api/v2/auth/token/get';
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = generateShopeeSignature({
      partnerKey,
      partnerId,
      path,
      timestamp,
    });

    const url = `${host}${path}?partner_id=${partnerId}&timestamp=${timestamp}&sign=${sign}`;
    const body = {
      code: codeStr,
      shop_id: Number(shopId),
      partner_id: partnerId,
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const raw = await res.text();
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      this.logger.error(`Shopee token resposta não-JSON: ${raw.slice(0, 500)}`);
      throw new InternalServerErrorException('Resposta inválida da Shopee');
    }

    const err = data.error;
    if (err != null && err !== '' && err !== 0) {
      const msg = (data.message as string) || String(err);
      throw new BadRequestException(`Shopee: ${msg}`);
    }

    const inner = (data.response ?? data) as Record<string, unknown>;
    const accessToken = String(inner.access_token ?? '');
    const refreshToken = String(inner.refresh_token ?? '');
    const expireIn = Number(inner.expire_in ?? 0);
    const sid = inner.shop_id ?? shopId;

    if (!accessToken) {
      throw new InternalServerErrorException(
        'Shopee não retornou access_token; verifique partner/callback.',
      );
    }

    const tokenExpiresAt =
      expireIn > 0 ? new Date(Date.now() + expireIn * 1000) : null;

    let store = await this.storeRepository.findOne({
      where: { shopId: String(sid) },
    });
    if (!store) {
      store = this.storeRepository.create({
        shopId: String(sid),
        shopName: null,
        partnerId,
        accessToken,
        refreshToken: refreshToken || null,
        tokenExpiresAt,
        status: 'active',
      });
    } else {
      store.accessToken = accessToken;
      store.refreshToken = refreshToken || store.refreshToken;
      store.tokenExpiresAt = tokenExpiresAt;
      store.partnerId = partnerId;
      store.status = 'active';
    }

    store = await this.storeRepository.save(store);
    await this.tryFetchAndSaveShopName(store, partnerId, partnerKey, host);
    return store;
  }

  /**
   * Preenche shop_name via GET /api/v2/shop/get_shop_info (não bloqueia OAuth se falhar).
   */
  private async tryFetchAndSaveShopName(
    store: ShopeeStore,
    partnerId: number,
    partnerKey: string,
    host: string,
  ): Promise<void> {
    const accessToken = String(store.accessToken ?? '').trim();
    if (!accessToken) return;

    const path = '/api/v2/shop/get_shop_info';
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = generateShopeeSignature({
      partnerKey,
      partnerId,
      path,
      timestamp,
      accessToken,
      shopId: store.shopId,
    });
    const q = new URLSearchParams({
      partner_id: String(partnerId),
      timestamp: String(timestamp),
      sign,
      access_token: accessToken,
      shop_id: String(store.shopId),
    });
    const url = `${host}${path}?${q.toString()}`;

    try {
      const res = await fetch(url, { method: 'GET' });
      const raw = await res.text();
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        this.logger.warn(`Shopee get_shop_info não-JSON: ${raw.slice(0, 200)}`);
        return;
      }
      const err = data.error;
      if (err != null && err !== '' && err !== 0) return;
      const inner = (data.response ?? data) as Record<string, unknown>;
      const name =
        inner.shop_name != null
          ? String(inner.shop_name)
          : inner.shopName != null
            ? String(inner.shopName)
            : '';
      if (name.trim()) {
        store.shopName = name.trim();
        await this.storeRepository.save(store);
      }
    } catch (e) {
      this.logger.warn(`Shopee get_shop_info falhou: ${e}`);
    }
  }

  /**
   * Insere ou atualiza pedido e dispara automação do funil (PASSO 4).
   */
  async upsertOrderAndLink(input: {
    orderSn: string;
    totalAmount: string | number;
    orderStatus: string;
    customerName?: string | null;
    shippingCarrier?: string | null;
  }): Promise<ShopeeOrder> {
    const orderSn = String(input.orderSn ?? '').trim();
    if (!orderSn) throw new BadRequestException('order_sn obrigatório');

    const totalAmount = String(input.totalAmount ?? '0');
    let row = await this.orderRepository.findOne({
      where: { orderSn },
      relations: ['panelItem'],
    });

    if (!row) {
      row = this.orderRepository.create({
        orderSn,
        totalAmount,
        orderStatus: String(input.orderStatus ?? ''),
        customerName: input.customerName ?? null,
        shippingCarrier: input.shippingCarrier ?? null,
        panelItem: null,
      });
      row = await this.orderRepository.save(row);
      await this.automation.linkOrderToPanel(row);
    } else {
      row.totalAmount = totalAmount;
      row.orderStatus = String(input.orderStatus ?? '');
      row.customerName = input.customerName ?? row.customerName;
      row.shippingCarrier = input.shippingCarrier ?? row.shippingCarrier;
      row = await this.orderRepository.save(row);
      if (!row.panelItem) await this.automation.linkOrderToPanel(row);
    }

    return (
      (await this.orderRepository.findOne({
        where: { orderSn: row.orderSn },
        relations: ['panelItem'],
      })) ?? row
    );
  }
}
