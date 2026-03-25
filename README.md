# WhatsApp CRM (NeoZap)
<img width="168" height="79" alt="Screenshot 2026-03-18 095248" src="https://github.com/user-attachments/assets/8811edac-229d-4238-be80-690e0d1b7c8a" />

<img width="1910" height="898" alt="Screenshot 2026-03-25 104059" src="https://github.com/user-attachments/assets/3f630cdc-cc55-485c-b10a-d52bd1f5d0d3" />

## Desenvolvimento

Na **raiz do repositório** (recomendado — evita `ECONNREFUSED` no proxy do Vite):

```bash
npm install
npm run dev
```

Isso sobe o **Nest** (`backend`) e só depois o **Vite** (`frontend`), quando a porta **3000** estiver ouvindo.

### Alternativa (dois terminais)

1. `cd backend && npm run start:dev`
2. `cd frontend && npm run dev`

Se o front subir **antes** do API, o Vite mostrará erro de proxy até o Nest iniciar; recarregue a página depois.

### Variáveis úteis

- `VITE_PROXY_TARGET` — se o Nest não estiver em `http://127.0.0.1:3000` (ver `frontend/.env.example`).
- `PORT` no `backend/.env` — porta do Nest (padrão 3000).
