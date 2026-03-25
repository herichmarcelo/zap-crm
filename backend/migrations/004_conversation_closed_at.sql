-- Data/hora em que o atendimento foi encerrado (modo leitura no CRM).
ALTER TABLE conversation ADD COLUMN IF NOT EXISTS closed_at TIMESTAMP NULL;
