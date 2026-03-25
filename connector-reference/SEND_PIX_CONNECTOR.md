# Conector Go (whatsmeow) — cobrança PIX nativa

## WhatsMiau v0.3.2 (Swagger) — botões

O CRM **Nest** (`chat.service.ts` → `sendPixPayment`) chama:

`POST {WHATS_MIAU_BASE_URL}/instance/{instance}/message/buttons`

Sobrescreva com `WHATS_MIAU_MESSAGE_BUTTONS_PATH` se o path usar prefixo (ex.: `/v1/instance/{instance}/message/buttons`).

Corpo: `number`, `title`, `description`, `footer`, `buttons[]` com `displayText`, `id`, `type` (`reply` na integração atual), mais `name`, `key`, `keyType`, `currency` no objeto do botão. Em falha HTTP, o Nest regista `console.error('[PIX_DEBUG]', corpo)`.

---

## Fluxo legado (sendPix nativo whatsmeow)

Alguns forks usam:

`POST {WHATS_MIAU_BASE_URL}{WHATS_MIAU_SEND_PIX_PATH ou /v1/message/sendPix}/:instanceId`

Corpo: JSON com `buttonParamsJson`, `nativeFlowButtonName`, `waHints`, etc.

## HTTP 404 + `{"message":"Not Found"}`

Indica **rota não registrada** no conector (não é erro do WhatsApp). Implemente o handler ou ajuste `WHATS_MIAU_SEND_PIX_PATH` no `.env` do backend se o path do seu serviço for outro.

## Quatro regras (manual whatsmeow)

1. **Sem `FutureProofMessage` / `DocumentWithCaptionMessage` no PIX**  
   Envie mensagem direta: `&waProto.Message{ InteractiveMessage: interactiveMsg }`.

2. **Nó `biz` plano** (um único atributo, sem filhos aninhados):

   ```go
   extraNodes := []waBinary.Node{{
     Tag:   "biz",
     Attrs: waBinary.Attrs{"native_flow_name": "payment_info"}, // ou "order_details" (Review & Pay)
   }}
   ```

3. **`NativeFlowButton.Name`** deve ser exatamente `"payment_info"` (PIX) ou `"review_and_pay"` (Review & Pay), alinhado a `nativeFlowButtonName` no JSON.

4. **`total_amount` e valores monetários** (BRL): `value` em **centavos** inteiros, `offset: 100`  
   Ex.: R$ 0,01 → `value: 1`, `offset: 100`.

5. **`key_type`** no JSON (`payment_settings[].pix_static_code.key_type`): sempre **maiúsculas** (`CPF`, `CNPJ`, `EVP`, …). O CRM já normaliza; o conector não deve reescrever para minúsculas.

## Arquivo de referência

Ver `pix_native_flow_whatsmeow.go` (snippet comentado; `go:build ignore`) para o esqueleto do envio.
