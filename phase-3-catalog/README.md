# Phase 3: Catalog Lambda

Third extraction. Products/Catalog is read-intensive and benefits from DynamoDB's low-latency reads.

## Architecture

```
                                    ┌─────────────────────────────────────────┐
                                    │          API Gateway (fachada)          │
                                    │                                         │
Cliente ───────────────────────────►│  /notifications/*  → Lambda + DynamoDB  │
                                    │  /reports/*        → Lambda             │
                                    │  /products/*       → Lambda + DynamoDB  │
                                    │  /api/*            → Monolith (HTTP)    │
                                    └────────────┬────────────────────────────┘
                                                 │
                     ┌───────────────────────────┼────────────────────────┐
                     │                           │                        │
           ┌─────────▼─────────┐        ┌────────▼────────┐    ┌──────────▼──────────┐
           │  Notifications λ  │        │   Reports λ     │    │     Monolito        │
           │  + DynamoDB       │        │                 │    │  /api/users         │
           │                   │        │  - Dashboard    │    │  /api/orders ──┐    │
           │  - CRUD           │        │  - Sales        │    │                │    │
           │  - Send pending   │        │  - Products     │    │                │    │
           │  - Stats          │        │  - Users        │    │                │    │
           └─────────▲─────────┘        └─────────────────┘    └───────┬────────┘    │
                     │                                                  │           │
                     │   notificationBridge                             │           │
                     │   (HTTP POST via API Gateway)                    │           │
                     └──────────────────────────────────────────────────┘           │
                                                                                    │
                              orderService ─────────────────────────────────────────┘

                                        ┌──────────────────┐
                                        │   Catalog λ       │
                                        │  + DynamoDB       │
                                        │                   │
                                        │  - CRUD           │
                                        │  - Categories     │
                                        │  - Stock mgmt     │
                                        └───────────────────┘
```

## Routing Table

| Path | Target | Status |
|------|--------|--------|
| `/notifications/*` | Lambda + DynamoDB | Migrado (Phase 1) |
| `/reports/*` | Lambda | Migrado (Phase 2) |
| `/products/*` | Lambda + DynamoDB | **Migrado** |
| `/api/users/*` | Monolith | Original |
| `/api/orders/*` | Monolith | Original |

## Notification Bridge (Phases 1-3)

El `notificationBridge` sigue activo. Cuando el monolito crea o actualiza órdenes:

```
orderService → notificationBridge → API Gateway → Notifications Lambda → DynamoDB
```

En Phase 4, este puente HTTP se reemplaza por **SQS** para comunicación asíncrona y desacoplada.

## Why Catalog Third?

1. **Read-intensive** - Products are queried frequently, DynamoDB excels here
2. **Independent data** - Products don't have complex relationships with orders in reads
3. **Stock management** - Simple atomic updates with DynamoDB
4. **High visibility** - Catalog is customer-facing, benefits from low latency

## Data Migration Strategy

When extracting products to DynamoDB:
1. **Dual-write** (not implemented here, recommended for production): Write to both SQLite and DynamoDB
2. **Backfill**: Migrate existing products from SQLite to DynamoDB
3. **Switch reads**: API Gateway routes `/products/*` to Lambda
4. **Remove writes**: Monolith stops writing to products table

## Next: Phase 4

Extract **Orders** to Lambda. This is the most complex extraction because orders interact with users, products, and notifications. We'll use **SQS** for async communication with the monolith.
