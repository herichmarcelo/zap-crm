# Fotos de perfil (foto real WhatsApp — só URL)

O NeoZap **não armazena binário**: persiste a URL retornada pelo conector (equivalente a **whatsmeow `GetProfilePictureInfo(jid, false)`**), tipicamente **`https://pps.whatsapp.net/...`**.

## Banco

- Tabela física **`contact`** (singular), não `contacts`.
- Coluna física **`profile_pic_url`** como **`TEXT`** (URLs `pps.whatsapp.net` com `oe`/`oh` são longas; VARCHAR curto quebra a imagem e o React cai no Dicebear).
- **`last_avatar_update`**: carimbo da última busca (worker + refresh).

Scripts SQL (Postgres, sem `synchronize`):

- `sql/ensure_profile_pic_url_column.sql` — renomeia `profilePicUrl` legado ou cria coluna **TEXT**.
- `sql/profile_pic_url_varchar_to_text.sql` — promove coluna antiga VARCHAR → TEXT.
- `sql/add_last_avatar_update.sql` — carimbo do worker.

**SQLite legado:** se a coluna antiga se chama `profilePicUrl`, alinhe ao novo nome ou mantenha sync/migração manual para não perder dados.

## Testar o conector (profile pic)

Na pasta `backend`, com `WHATS_MIAU_BASE_URL` (e opcionalmente `WHATS_MIAU_API_KEY`) no `.env`:

```bash
npm run test:whatsmiau-profile-pic -- <instanceId> <telefone_ou_jid>
# exemplo:
npm run test:whatsmiau-profile-pic -- main 5511999999999
```

O script chama **as mesmas três rotas** que `fetchRemoteProfilePictureUrl` e imprime status + corpo. Se tudo estiver certo, você verá uma URL `https://pps.whatsapp.net/...`. **404** em todas significa que o WhatsMiau **não expõe** esses paths (ou o `instanceId` não existe) — é preciso alinhar a API do conector com o CRM.

## Backend (NestJS + WhatsMiau — equivalente ao “Go + whatsmeow”)

- **`ChatService.fetchRemoteProfilePictureUrl()`** — tenta várias rotas no conector (`GET/POST …/v1/chat/profilePic`, `fetchProfilePictureUrl`, `contact/profilePic`, `misc/profilePic`). Timeout configurável: **`WHATS_MIAU_PROFILE_PIC_TIMEOUT_MS`** (default 8000). Log detalhado de HTTP falho: **`PROFILE_PIC_DEBUG=true`**.
- **`tryEnrichContactProfilePic`** — só ignora se já existir URL **completa** (≥ 64 chars, `http…`); URLs curtas/truncadas disparam nova busca.
- **`upsertContacts`** — só grava `profilePicUrl` vinda do webhook se passar na mesma validação (evita persistir link cortado).
- **`enqueueAvatarFetchForContactsAfterSync`** — após `findContacts`/sync em massa, até **120** contatos sem foto completa no payload recebem busca ativa (o worker cobre o resto).
- **`AvatarSyncWorker`** — cron **03:00** (`0 3 * * *`). Env: `AVATAR_SYNC_CRON`, `AVATAR_SYNC_BATCH`, `AVATAR_SYNC_MAX_AGE_HOURS`, `AVATAR_SYNC_MAX_ROUNDS`.
- Links **expiram** (`oe=`, etc.); worker diário, Socket **`requestAvatarRefresh`** e **`POST /chat/contacts/:id/refresh-profile-pic`** renovam a URL.

## Frontend

- **`ContactAvatar`**: `src = profilePicUrl || dicebearFallback`; **`onError`** → refresh (Socket **ou** POST `refresh-profile-pic` se não houver WS) → Dicebear / iniciais.
- Passe **`contactId`** para o gatilho de nova URL.
