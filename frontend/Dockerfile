FROM node:20-alpine

WORKDIR /app

# Copia os arquivos de definição (agora o lock estará corrigido)
COPY package*.json ./

# A flag --legacy-peer-deps é CRUCIAL aqui para o npm ci aceitar o Vite 8
RUN npm ci --legacy-peer-deps

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]