-- PostgreSQL: apaga TODOS os contatos, conversas, mensagens e sessões de chatbot ligadas a conversas.
-- Não apaga: user, team, whats_app_instance, chatbot (apenas a tabela de definição do bot).
--
-- Ajuste os nomes das tabelas se o TypeORM tiver gerado outro padrão (veja com \dt no psql).
-- Padrão TypeORM com @Entity() sem nome customizado costuma ser:
--   contact, conversation, message, chatbot_session
--
-- Uso:
--   psql -h HOST -U USER -d DATABASE -f scripts/clear-contacts-and-conversations.postgres.sql
--
BEGIN;

TRUNCATE TABLE
  message,
  chatbot_session,
  conversation,
  contact
RESTART IDENTITY CASCADE;

COMMIT;
