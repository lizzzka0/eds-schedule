# EDS Schedule — серверная часть

Backend реализован на NestJS и TypeScript. Он принимает HTTP-запросы, выполняет прикладную логику, проверяет входные данные и права доступа, работает с PostgreSQL через Prisma ORM.

## Структура

- src/ — контроллеры, сервисы, модули, DTO, защитные компоненты и модульные тесты.
- src/admin/ — административные операции со справочниками, расписанием и занятиями.
- src/auth/ — аутентификация, сеансы, проверка пароля, AuthGuard и CsrfGuard.
- src/prisma/ — взаимодействие с базой данных.
- prisma/ — схема данных и миграции.
- test/ — интеграционные тесты.

## Запуск

Выполните подготовку PostgreSQL и backend/.env по [главному README](../README.md). Из каталога backend:

```powershell
npm ci
npx prisma migrate deploy --config ./prisma7.config.ts
npx prisma generate --config ./prisma7.config.ts
npm run start:dev
```

По умолчанию API доступен на http://localhost:3000.

## Создание локальной учётной записи администратора

После настройки базы eds_schedule выполните сборку в каталоге backend:

```powershell
npm run build
```

Затем в PowerShell:

```powershell
$username = Read-Host "Введите логин"
$fullName = Read-Host "Введите полное имя"
$securePassword = Read-Host "Введите пароль" -AsSecureString
$password = [System.Net.NetworkCredential]::new("", $securePassword).Password
$oldEncoding = $OutputEncoding

try {
    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    @{
        username = $username
        fullName = $fullName
        password = $password
    } | ConvertTo-Json -Compress | node .\dist\auth\create-admin.js
}
finally {
    $OutputEncoding = $oldEncoding
    Remove-Variable password, securePassword -ErrorAction SilentlyContinue
}
```

Логин: от 3 до 100 символов (латиница, цифры, точка, подчёркивание и дефис). Пароль: минимум 15 символов и максимум 1024 байта UTF-8. Скрипт предназначен для локальной базы eds_schedule и не перезаписывает существующую учётную запись.

## Проверки

```powershell
npm test -- --runInBand
npm run lint
npm run build
```

Интеграционное тестирование требует отдельной базы eds_schedule_test со схемой schedule, файла backend/.env.test с TEST_DATABASE_URL и выделенного набора данных [05_seed_test_data.sql](../database/05_seed_test_data.sql).

После подготовки тестовой базы примените миграции:

```powershell
npx prisma migrate deploy --config ./prisma-test.config.ts
```

Затем выполните 05_seed_test_data.sql **только в тестовой базе**. После этого запустите тесты:

```powershell
npm run test:e2e -- --runInBand
```

Подробные инструкции по подготовке тестовой базы — в [технической справке, раздел 8.9](../docs/technical-reference.md).

Не использовать рабочую базу для интеграционных тестов.

[Результаты тестирования](../docs/testing/backend-test-results.md) · [Модель базы данных](../docs/architecture/database-design.md) · [Схема Prisma](prisma/schema.prisma)
