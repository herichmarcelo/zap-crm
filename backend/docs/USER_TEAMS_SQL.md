# Usuários ↔ Equipes (N:N)

Tabela associativa criada pelo TypeORM: **`users_teams_team`**

- Colunas: **`userId`** (FK → `user.id`), **`teamId`** (FK → `team.id`)
- Chave primária composta: `(userId, teamId)`

## Listar todos os usuários de uma equipe (ex.: equipe `1`)

**PostgreSQL**

```sql
SELECT u.*
FROM "user" u
INNER JOIN users_teams_team utt ON utt."userId" = u.id
WHERE utt."teamId" = 1
ORDER BY u.name;
```

**SQLite**

```sql
SELECT u.*
FROM user u
INNER JOIN users_teams_team utt ON utt.userId = u.id
WHERE utt.teamId = 1
ORDER BY u.name;
```

## Listar equipes de um usuário (ex.: usuário `5`)

```sql
SELECT t.*
FROM team t
INNER JOIN users_teams_team utt ON utt."teamId" = t.id
WHERE utt."userId" = 5;
```

> A coluna legada **`user.teamId`** (um único time) pode ainda existir no banco; a fonte de verdade para múltiplas equipes é **`users_teams_team`**.
