-- ==================================================
-- EDS Schedule
-- Расширение структуры базы данных
-- Сеансы авторизации и связи пользователей
-- с версиями расписания
-- ==================================================

BEGIN;

-- ==========================================
-- 1. Расширение таблицы schedules
-- ==========================================

ALTER TABLE "schedules"
ADD COLUMN "created_by" INTEGER,
ADD COLUMN "published_by" INTEGER;

-- ==========================================
-- 2. Создание таблицы sessions
-- ==========================================

CREATE TABLE "sessions" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL
        DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),

    CONSTRAINT "sessions_pkey"
        PRIMARY KEY ("id")
);

-- ==========================================
-- 3. Создание индексов
-- ==========================================

CREATE UNIQUE INDEX "sessions_token_hash_key"
ON "sessions"("token_hash");

CREATE INDEX "sessions_user_id_idx"
ON "sessions"("user_id");

CREATE INDEX "sessions_expires_at_idx"
ON "sessions"("expires_at");

CREATE INDEX "schedules_created_by_idx"
ON "schedules"("created_by");

CREATE INDEX "schedules_published_by_idx"
ON "schedules"("published_by");

-- ==========================================
-- 4. Создание внешних ключей
-- ==========================================

ALTER TABLE "schedules"
ADD CONSTRAINT "schedules_created_by_fkey"
FOREIGN KEY ("created_by")
REFERENCES "users"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

ALTER TABLE "schedules"
ADD CONSTRAINT "schedules_published_by_fkey"
FOREIGN KEY ("published_by")
REFERENCES "users"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

ALTER TABLE "sessions"
ADD CONSTRAINT "sessions_user_id_fkey"
FOREIGN KEY ("user_id")
REFERENCES "users"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

-- ==========================================
-- 5. Дополнительные ограничения CHECK
-- ==========================================

-- Срок действия сеанса должен заканчиваться
-- позднее момента его создания.

ALTER TABLE "sessions"
ADD CONSTRAINT "chk_sessions_expiration"
CHECK (
    "expires_at" > "created_at"
);

-- Сеанс не может быть отозван раньше,
-- чем он был создан.

ALTER TABLE "sessions"
ADD CONSTRAINT "chk_sessions_revocation"
CHECK (
    "revoked_at" IS NULL
    OR "revoked_at" >= "created_at"
);

-- Хеш токена должен представлять собой
-- SHA-256 в шестнадцатеричном формате.

ALTER TABLE "sessions"
ADD CONSTRAINT "chk_sessions_token_hash"
CHECK (
    "token_hash" ~ '^[0-9a-f]{64}$'
);

-- Пользователь, опубликовавший расписание,
-- может быть указан только при наличии даты
-- публикации.

ALTER TABLE "schedules"
ADD CONSTRAINT "chk_schedules_published_by"
CHECK (
    "published_by" IS NULL
    OR "published_at" IS NOT NULL
);

COMMIT;
