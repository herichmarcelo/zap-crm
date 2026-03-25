# Foto de perfil (WhatsApp / whatsmeow)

Este repositório CRM usa o **backend NestJS** para persistir `contacts.profilePicUrl`. A busca da URL no provedor é feita via **WhatsMiau** (serviço Go/whatsmeow), em `ChatService.fetchRemoteProfilePictureUrl` → rotas como:

- `POST /v1/chat/profilePic/:instanceId`
- `POST /v1/chat/fetchProfilePictureUrl/:instanceId`

No conector Go, o equivalente a `client.GetProfilePicThumb(jid)` deve retornar uma URL HTTPS da imagem; o CRM grava essa string em **`profilePicUrl`** (coluna mapeada pela entidade `Contact`).

## Sincronização ao salvar contato (CRM)

Após `POST /chat/contacts` e `PUT /chat/contacts/:id`, o serviço agenda `tryEnrichContactProfilePic` com o JID/telefone do contato e a instância inferida da conversa (ou `main`).

## Teste de UI (dev)

1. Coloque uma imagem em `frontend/public/cliente/foto_teste.jpg` (ou use a cópia gerada no projeto).
2. Defina `FRONTEND_PUBLIC_URL=http://localhost:5173` (ou a URL do seu Vite).
3. `POST /api/chat/dev/contacts/:id/test-profile-pic` com body opcional `{ "imageUrl": "https://..." }`.

Em produção este endpoint fica desativado; use `ENABLE_DEV_CONTACT_TOOLS=true` se precisar forçar.
