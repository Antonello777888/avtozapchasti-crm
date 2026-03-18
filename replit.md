# АвтоЗапчасти — ERP/CRM платформа

## Overview

Полнофункциональная российская платформа автоматизации бизнеса (магазин автозапчастей). Включает полный ERP-функционал: заказы, склад, финансы, CRM, заказы поставщикам, отчёты, расчёт зарплаты, ролевой доступ.

## Реализованные улучшения (Block 5 — Удаление связанных документов)

- **Удаление связанных документов**: В секции "Связанные документы" на странице заказа добавлены кнопки удаления (корзина) для платежей, реализаций, возвратов и доп. записей. Доступно только администраторам.
  - **Удаление платежа**: soft-delete, откат баланса финансового счёта, пересчёт `total_paid` в заказе
  - **Удаление реализации**: soft-delete, восстановление остатков на складе, позиции возвращаются в статус "ожидает"
  - **Удаление возврата**: soft-delete, если `returnToStock` — товар списывается со склада обратно, позиции возвращаются в статус "реализован"
  - **Удаление доп. записи**: полное удаление (у extras нет soft-delete)
- **Фильтрация удалённых документов**: Все запросы связанных документов (`getOrderFull`, `GET /orders/:id/payments`, `GET /finance/payments`, отчёты) теперь фильтруют записи с `deletedAt IS NOT NULL`
- **Корректный расчёт**: `total_paid` и финансовые сводки теперь учитывают только не удалённые платежи

## Реализованные улучшения (Block 4 — Каталог и склад)

- **Авто-создание товара в каталоге**: При добавлении новой позиции в заказ покупателя (`POST /orders/:id/items`) без `productId` — сервер автоматически ищет товар по артикулу или названию; если не найден — создаёт новый в `productsTable` и связывает позицию с ним через `productId`. Аналогично для `POST /receipts` при создании прихода.
- **Приход обновляет остатки**: `POST /receipts/:id/post` обновляет `stockLevelsTable` (или создаёт запись) только если у позиции прихода заполнен `productId`. Благодаря авто-созданию товара, теперь `productId` будет заполнен всегда.

## Реализованные улучшения (Block 3 — Редактирование)

- **Инлайн-редактирование позиций заказа**: В таблице позиций иконка карандаша открывает режим редактирования строки (кол-во, розн. цена, закуп. цена, заметка). Реализованные позиции защищены замком с подсказкой. Кнопка ✓ сохраняет, X отменяет.
- **Модал редактирования заказа**: Иконка карандаша рядом с "Клиент" в правой панели открывает модал: смена клиента (с предупреждением при наличии реализаций), менеджера, комментария, внутренней заметки.
- **Детальная страница заказа поставщика** (`/supplier-orders/:id`): Полный просмотр и редактирование — смена статуса, инлайн-редактирование позиций (название, артикул, кол-во, цена), добавление/удаление позиций, редактирование шапки (ожидаемая дата, трек-номер, комментарий). Редактирование заблокировано для статусов "Получен" и "Отменён".
- **Кликабельный номер заказа поставщика**: В списке заказов поставщика номер стал ссылкой на детальную страницу.
- **API для позиций заказа поставщика**: POST/PUT/DELETE `/supplier-orders/:id/items`, автоперерасчёт суммы.
- **Артикул товара**: При вводе автоматически удаляются все символы кроме латинских букв и цифр (и перевод в верхний регистр).

## Реализованные улучшения (Block 1)

- **Статусы заказов**: Исправлены метки статусов в списке и карточке заказа — теперь точно соответствуют БД: new, in_work, issued, cancelled, return, issued_to_realize, invoiced, debt, realized_not_issued
- **Себестоимость и маржа**: В таблице позиций заказа добавлены колонки "Закуп." (costPrice) и "Марж." (маржинальность %)
- **Флаги клиента**: Если клиент помечен noOrder или prepaymentOnly — в карточке заказа показывается заметный баннер предупреждения
- **Модал возврата**: Кнопка "Возврат" → выбор позиций, опция "Вернуть на склад", причина, склад
- **Модал доп. доход/расход**: Кнопка "Расход/доход" → тип (доход/расход), сумма, описание → POST /orders/:id/extras
- **Блок связанных документов**: Раздел "Связанные документы" показывает платежи, экстры, реализации, возвраты, заказы поставщику
- **Финансовая панель**: Детальная сводка с вал. маржей, доп. доходами/расходами и чистой прибылью
- **Автопривязка прихода**: При проведении прихода (`POST /receipts/:id/post`) автоматически находит подходящие позиции заказов по productId/articleSnapshot и обновляет costPrice + supplyStatus → "supplied"
- **API хуки**: Добавлены useAddOrderExtra, useReturnOrder

## Stack

- **Monorepo**: pnpm workspaces
- **Node.js**: 24, **TypeScript**: 5.9
- **Backend**: Express 5, PostgreSQL + Drizzle ORM
- **Frontend**: React 19 + Vite 7 + Tailwind CSS + shadcn/ui
- **State**: TanStack Query v5 (React Query)
- **Routing**: Wouter
- **Auth**: Token-based (localStorage `auth_token` → `Authorization: Bearer session_<userId>`)

## Structure

```
├── artifacts/
│   ├── api-server/         # Express API (all backend routes)
│   └── bizru/              # React + Vite frontend
├── lib/
│   ├── api-client-react/   # Old generated hooks (only used for login)
│   ├── api-zod/            # Generated Zod schemas
│   └── db/                 # Drizzle ORM schema + DB connection
```

## Authentication

- Token stored in `localStorage` as `auth_token`, format: `session_<userId>`
- `Authorization: Bearer session_<userId>` header on every API request
- Middleware in `artifacts/api-server/src/app.ts` parses token → sets `req.session = { userId }`
- Credentials: `admin@business.ru` / `admin123`, `manager@business.ru` / `manager123`

## Frontend API Client

**New custom hooks** in `artifacts/bizru/src/lib/api.ts`:
- Sends auth token from localStorage automatically
- Uses `BASE_URL + "/api"` prefix (Vite path-based routing)
- All pages use hooks from this file: `useOrders`, `useClients`, `useProducts`, `useFinance`, `useMe`, etc.

## Frontend Pages & Routes

| Route | Page | Description |
|-------|------|-------------|
| `/` | Dashboard | Сводка: выручка, заказы, остатки |
| `/orders` | Orders list | Заказы покупателей с фильтрами |
| `/orders/:id` | Order detail | Полный заказ: позиции, реализации, оплаты |
| `/clients` | Clients | CRM: клиенты, телефоны, авто |
| `/suppliers` | Suppliers | Поставщики |
| `/finance` | Finance | Счета, платежи, движения денег |
| `/warehouse/products` | Products | Товары с остатками |
| `/warehouse/stock` | Stock | Остатки по складам |
| `/warehouse/receipts` | Receipts | Приходы на склад |
| `/warehouse/movements` | Movements | Движения товаров |
| `/supplier-orders` | Supplier Orders | Заказы поставщикам |
| `/reports` | Reports | P&L, топ-товары |
| `/reports/salary` | Salary | Расчёт зарплаты менеджеров |
| `/admin/users` | Users | Управление пользователями |
| `/admin/modules` | Modules | Включение/отключение модулей |
| `/references` | References Hub | Хаб справочников |
| `/references/organizations` | Organizations | CRUD организаций (ИНН, директор, реквизиты) |
| `/references/warehouses` | Warehouses | CRUD складов |
| `/references/units` | Units | CRUD единиц измерения |
| `/warehouse/writeoffs` | Write-offs | Списания товаров со склада |
| `/settings` | Settings | Настройки организации, % менеджеров |

## Backend API Routes (all under /api)

- `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`
- `GET/POST /orders`, `GET/PUT /orders/:id`, `POST /orders/:id/realize`, `POST /orders/:id/return`, `POST /orders/:id/payments`
- `GET/POST/PUT/DELETE /clients`, `GET/POST/PUT/DELETE /suppliers`
- `GET/POST/PUT/DELETE /warehouse/products`, `GET /warehouse/stock`, `GET/POST /warehouse/receipts`, `GET /warehouse/movements`
- `GET/POST/PUT/DELETE /finance/accounts`, `GET /finance/transactions`
- `GET/POST/PUT /supplier-orders`
- `GET /reports/dashboard`, `GET /reports/pnl`, `GET /reports/salary`, `GET /reports/top-products`, `GET /reports/stock`
- `GET/PUT /modules`, `GET/POST/PUT/DELETE /admin/users`
- `GET/POST/PUT/DELETE /organizations`
- `GET/POST/PUT/DELETE /warehouses` (supports `?all=1` for inactive)
- `GET/POST/PUT/DELETE /units`
- `POST /writeoffs` (validates stock before write-off, creates `write_off` stock movement)

## Database Schema (31 tables)

Key tables: `users`, `clients`, `suppliers`, `orders`, `order_items`, `order_realizations`, `realization_items`, `payments`, `products`, `stock_levels`, `warehouse_receipts`, `receipt_items`, `warehouse_movements`, `finance_accounts`, `finance_transactions`, `supplier_orders`, `supplier_order_items`, `modules`, `organizations`, `warehouses`, `units`

## Client Types

DB enum has exactly 3 values: `retail`, `wholesale`, `online` — never use `individual` or `company`

## API Helpers (lib/api.ts)

All pages use exported helpers: `apiGet(path, params?)`, `apiPost(path, body?)`, `apiPut(path, body?)`, `apiDel(path)`. The legacy `apiFetch` is still available but prefer typed helpers. `BASE = BASE_URL.replace(/\/$/, "") + "/api"`.

## Roles

- `admin` — полный доступ, управление пользователями и модулями
- `manager` — работа с заказами, клиентами, складом; без удаления записей

## Demo Data

- 6 товаров с остатками на складе
- 3 клиента (ООО Автопарк, ИП Сидоров, ООО МегаТрейд)
- 2 поставщика (ООО АвтоКомплект, ЗАО ЗапчастьСнаб)
- Финансовые счета (Основной, Касса, Сбербанк)
- Все модули включены по умолчанию
