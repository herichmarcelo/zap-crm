FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

EXPOSE 3000

# Dev mode with hot reload
CMD ["npm", "run", "start:dev"]

