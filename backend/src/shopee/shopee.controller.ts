import { Body, Controller, Get, Post, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { ShopeeService } from './shopee.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('shopee')
export class ShopeeController {
  constructor(private readonly shopeeService: ShopeeService) {}

  /**
   * Estado da integração (credenciais salvas, loja, token) — sem expor a Partner Key.
   */
  @Get('config')
  @UseGuards(JwtAuthGuard)
  async config() {
    return this.shopeeService.getIntegrationConfig();
  }

  /**
   * Salva Partner ID e Partner Key (tela "Configuração de desenvolvedor").
   */
  @Post('credentials')
  @UseGuards(JwtAuthGuard)
  async saveCredentials(@Body() body: { partnerId?: number; partnerKey?: string }) {
    const partnerId = Number(body?.partnerId);
    const partnerKey = String(body?.partnerKey ?? '');
    await this.shopeeService.saveCredentials(partnerId, partnerKey);
    return { ok: true };
  }

  /**
   * Retorna URL de autorização Shopee API v2 (JSON { url }).
   * Protegido: só usuários logados iniciam OAuth.
   */
  @Get('auth')
  @UseGuards(JwtAuthGuard)
  async auth() {
    const url = await this.shopeeService.buildAuthUrl();
    return { url };
  }

  /**
   * Callback OAuth (público — o navegador da Shopee redireciona aqui).
   * Query: code, shop_id
   */
  @Get('callback')
  async callback(
    @Query('code') code: string,
    @Query('shop_id') shopId: string,
    @Res() res: Response,
  ) {
    const origin = String(process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173').replace(
      /\/+$/,
      '',
    );
    const path = String(process.env.SHOPEE_OAUTH_SUCCESS_PATH ?? '/');
    const safePath = path.startsWith('/') ? path : `/${path}`;
    const okRedirect = `${origin}${safePath}?shopee=connected`;
    const errRedirect = (msg: string) =>
      `${origin}${safePath}?shopee=error&reason=${encodeURIComponent(msg.slice(0, 400))}`;

    try {
      await this.shopeeService.handleOAuthCallback(code, shopId);
      return res.redirect(302, okRedirect);
    } catch (e: unknown) {
      const message =
        e && typeof e === 'object' && 'message' in e
          ? String((e as { message?: string }).message)
          : 'Falha ao conectar a loja Shopee';
      return res.redirect(302, errRedirect(message));
    }
  }
}
