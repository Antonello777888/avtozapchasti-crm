# Business Platform (Business.ru Clone)

## Overview

A full-featured Russian-language business automation platform similar to Business.ru. Features a modular architecture where each module can be enabled/disabled from the admin panel.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **Charts**: Recharts
- **Routing**: Wouter
- **Auth**: Token-based (localStorage + Authorization header)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (all backend routes)
│   └── bizru/              # React + Vite frontend
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
└── scripts/                # Utility scripts
```

## Modules

All modules can be toggled from **Admin > Modules** page:

1. **CRM** - Clients, Deals (Kanban), Tasks management
2. **Склад (Warehouse)** - Products inventory, Stock movements, Suppliers
3. **Касса (POS)** - Point of Sale, Sales history, New sale with cart
4. **Отчеты (Reports)** - Sales summary, Top products, Inventory status with charts
5. **Администрирование (Admin)** - User management, Module toggles

## Authentication

- Session token stored in `localStorage` as `auth_token`
- Token format: `session_<userId>`
- Default credentials: `admin@business.ru` / `admin123`
- Password hash: SHA-256 with `bizru_salt`

## Database Schema

- `users` - User accounts with roles (admin, manager, cashier, warehouse)
- `modules` - Module enable/disable state
- `clients` - CRM clients
- `deals` - CRM deals with status pipeline
- `tasks` - CRM tasks
- `suppliers` - Product suppliers
- `products` - Product catalog with stock tracking
- `stock_movements` - Inventory movement history
- `sales` - POS sales with JSON items array
- `notifications` - User notifications

## API Routes

- `GET/POST /api/auth/*` - Authentication
- `GET/PUT /api/modules*` - Module management
- `GET/POST/PUT/DELETE /api/users*` - User management
- `GET/POST/PUT/DELETE /api/crm/*` - CRM (clients, deals, tasks)
- `GET/POST/PUT/DELETE /api/warehouse/*` - Warehouse (products, movements, suppliers)
- `GET/POST /api/pos/*` - POS (sales)
- `GET /api/reports/*` - Reports
- `GET /api/dashboard/stats` - Dashboard statistics
- `GET/PUT /api/notifications*` - Notifications
