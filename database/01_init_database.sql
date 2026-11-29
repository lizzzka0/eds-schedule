-- ==================================================
-- EDS Schedule
-- Первоначальная настройка PostgreSQL
-- ==================================================
--
-- Основная база: eds_schedule
-- Вспомогательная база: eds_schedule_shadow
-- Пользователь: eds_dev
-- Схема: schedule
--
-- Скрипт предназначен для настройки нового окружения.
-- Разделы выполняются последовательно в соответствующих
-- базах данных, а не единым запуском.
--
-- Реальные пароли в данном файле не хранятся.
-- ==================================================


-- ==================================================
-- 1. Создание пользователя PostgreSQL
-- Подключение: postgres
-- Выполняется администратором PostgreSQL
-- ==================================================

CREATE ROLE eds_dev
WITH
    LOGIN
    NOSUPERUSER
    NOCREATEDB
    NOCREATEROLE
    NOREPLICATION;

-- Пароль необходимо установить отдельно.
-- Пример команды для локального выполнения:
--
-- ALTER ROLE eds_dev WITH PASSWORD 'YOUR_PASSWORD';
--
-- Не сохранять настоящий пароль в репозитории.


-- ==================================================
-- 2. Создание баз данных
-- Подключение: postgres
-- Каждая команда выполняется отдельно
-- В режиме Auto Commit
-- ==================================================

CREATE DATABASE eds_schedule;

CREATE DATABASE eds_schedule_shadow
OWNER eds_dev;

GRANT CONNECT ON DATABASE eds_schedule
TO eds_dev;

GRANT CONNECT ON DATABASE eds_schedule_shadow
TO eds_dev;


-- ==================================================
-- 3. Настройка основной базы данных
-- Переключить подключение на eds_schedule
-- ==================================================

SELECT current_database();

CREATE SCHEMA IF NOT EXISTS schedule
AUTHORIZATION eds_dev;

ALTER SCHEMA schedule OWNER TO eds_dev;

ALTER DATABASE eds_schedule
SET search_path TO schedule;

SET search_path TO schedule;

-- Удаление стандартной схемы только в новой базе.
-- RESTRICT предотвращает удаление непустой схемы.

DROP SCHEMA IF EXISTS public RESTRICT;

GRANT USAGE, CREATE ON SCHEMA schedule
TO eds_dev;


-- ==================================================
-- 4. Проверка настройки основной базы
-- ==================================================

SELECT
    current_database(),
    current_schema(),
    current_user;

SHOW search_path;

SELECT
    schema_name,
    schema_owner
FROM information_schema.schemata
WHERE schema_name = 'schedule';

SELECT
    has_database_privilege(
        'eds_dev',
        'eds_schedule',
        'CONNECT'
    ) AS can_connect,

    has_schema_privilege(
        'eds_dev',
        'schedule',
        'USAGE'
    ) AS can_use_schema,

    has_schema_privilege(
        'eds_dev',
        'schedule',
        'CREATE'
    ) AS can_create_objects;


-- ==================================================
-- 5. Настройка вспомогательной базы
-- Переключить подключение на eds_schedule_shadow
-- ==================================================

SELECT current_database();

CREATE SCHEMA IF NOT EXISTS schedule
AUTHORIZATION eds_dev;

ALTER SCHEMA schedule OWNER TO eds_dev;

ALTER DATABASE eds_schedule_shadow
SET search_path TO schedule;

SET search_path TO schedule;

DROP SCHEMA IF EXISTS public RESTRICT;

GRANT USAGE, CREATE ON SCHEMA schedule
TO eds_dev;


-- ==================================================
-- 6. Проверка настройки вспомогательной базы
-- ==================================================

SELECT
    current_database(),
    current_schema(),
    current_user;

SHOW search_path;

SELECT
    schema_name,
    schema_owner
FROM information_schema.schemata
WHERE schema_name = 'schedule';


-- ==================================================
-- 7. Проверка полномочий пользователя
-- ==================================================

SELECT
    rolname,
    rolcanlogin,
    rolsuper,
    rolcreaterole,
    rolcreatedb,
    rolreplication
FROM pg_roles
WHERE rolname = 'eds_dev';


-- ==================================================
-- 8. Дальнейшая настройка приложения
-- ==================================================
--
-- После подготовки PostgreSQL:
--
-- 1. Создать backend/.env.
-- 2. Настроить DATABASE_URL.
-- 3. Настроить SHADOW_DATABASE_URL.
-- 4. Установить зависимости backend: npm ci.
-- 5. Применить миграции: npx prisma migrate deploy.
-- 6. Сгенерировать Prisma Client: npx prisma generate.
-- 7. Выполнить database/02_check_database.sql.
-- 8. Выполнить database/03_test_constraints.sql.
-- 9. Выполнить database/04_seed_demo_data.sql.
--
-- SQL-структура прикладных таблиц создаётся
-- посредством миграций Prisma.
--
-- ==================================================
