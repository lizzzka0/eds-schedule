# EDS Schedule — клиентская часть

Frontend реализован на React, TypeScript и Vite. Включает публичное расписание, настройки доступности и защищённый кабинет методиста.

## Запуск

Из каталога frontend:

```powershell
npm ci
npm run dev
```

Публичное расписание: http://localhost:5173  
Кабинет методиста: http://localhost:5173/admin

Для работы требуется запущенный backend. API по умолчанию расположен на http://localhost:3000; при нестандартном адресе можно задать VITE_API_URL в локальном frontend/.env. Сам файл .env не добавляется в Git.

## Структура

- src/components/ — компоненты публичной и административной частей, редактор расписания.
- src/hooks/ — состояние авторизации, настроек доступности и загрузки данных.
- src/api/ — HTTP-клиент и взаимодействие с API.
- src/types/ — типы данных.
- src/utils/ — вспомогательные функции.
- public/ — статические ресурсы.

## Проверки

```powershell
npm test
npm run lint
npm run build
```

Для предварительного просмотра собранного frontend используется npm run preview; параметры подключения к API и допустимого источника задаются отдельно.

См. [главный README](../README.md), [инструкцию пользователя](../docs/user-guide.md) и [результаты тестирования](../docs/testing/frontend-test-results.md).
