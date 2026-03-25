import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { json, urlencoded } from 'express'; // Adicione estas importações
import { AppModule } from './app.module';

async function bootstrap() {
  const uploadRoot = join(process.cwd(), 'uploads');
  if (!existsSync(uploadRoot)) mkdirSync(uploadRoot, { recursive: true });

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });

  // --- CONFIGURAÇÃO DE LIMITES DE PAYLOAD ---
  // Sem isso o padrão (~100kb) gera 413 em sync/listas grandes do WhatsMiau
  app.use(json({ limit: '50mb' }));
  app.use(urlencoded({ limit: '50mb', extended: true }));

  app.useStaticAssets(uploadRoot, { prefix: '/uploads/' });
  app.enableCors();

  const port = process.env.PORT ?? 3000;
  await app.listen(port, '0.0.0.0');
  
  console.log(`🚀 CRM Backend rodando na porta ${port}`);
  console.log(`📂 Pasta de uploads: ${uploadRoot}`);
}
bootstrap();