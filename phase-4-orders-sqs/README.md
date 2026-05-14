# Phase 4: Orders Lambda + SQS

The most complex extraction. Orders interact with users, products, and notifications. We use **SQS for async communication** with the monolith to decouple the services.

## Evolution: Notification Bridge → SQS

En Phases 1-3, el monolito usaba `notificationBridge` (HTTP POST) para enviar notificaciones:

```
orderService → notificationBridge (HTTP) → API Gateway → Notifications Lambda
```

En Phase 4, Orders se extrae a Lambda y el bridge se reemplaza por **SQS**:

```
Orders Lambda → SQS (order-events.fifo) → Monolith SQS Consumer → Notifications Lambda
```

Esto desacopla completamente los servicios. El monolito ya no llama HTTP, solo consume eventos de la cola.

## Architecture

```
                                    ┌─────────────────────────────────────────┐
                                    │          API Gateway (fachada)          │
                                    │                                         │
Cliente ───────────────────────────►│  /notifications/*  → Lambda + DynamoDB  │
                                    │  /reports/*        → Lambda             │
                                    │  /products/*       → Lambda + DynamoDB  │
                                    │  /orders/*         → Lambda + DynamoDB  │
                                    │  /api/users/*      → Monolith (HTTP)    │
                                    └────────────┬────────────────────────────┘
                                                 │
                    ┌────────────────────────────┼────────────────────────┐
                    │                            │                        │
          ┌─────────▼─────────┐        ┌────────▼────────┐    ┌──────────▼──────────┐
          │  Notifications λ  │        │   Reports λ     │    │     Monolito        │
          │  + DynamoDB       │        │                 │    │  /api/users         │
          │                   │        │  - Dashboard    │    │                     │
          │  - CRUD           │        │  - Sales        │    │  SQS Consumer:      │
          │  - Send pending   │        │  - Products     │    │  - Validate user    │
          │  - Stats          │        │  - Users        │    │  - Validate stock   │
          └───────────────────┘        └─────────────────┘    │  - Create notif     │
                                                              └─────────────────────┘
                                                                       ▲
          ┌──────────────────┐                              SQS        │
          │   Catalog λ       │                              ┌──────────┘
          │  + DynamoDB       │                    ┌─────────▼─────────┐
          │                   │                    │   SQS Queue       │
          │  - CRUD           │                    │  order-events.fifo│
          │  - Categories     │                    │                   │
          │  - Stock mgmt     │                    │  - ORDER_CREATED  │
          └───────────────────┘                    │  - STATUS_CHANGED │
                                                   │  - ORDER_DELETED  │
          ┌──────────────────┐                     └───────────────────┘
          │   Orders λ        │
          │  + DynamoDB       │
          │                   │
          │  - Create order   │──── sends events ────► SQS
          │  - Update status  │
          │  - Get stats      │
          └───────────────────┘
```

## Routing Table

| Path | Target | Status |
|------|--------|--------|
| `/notifications/*` | Lambda + DynamoDB | Migrado (Phase 1) |
| `/reports/*` | Lambda | Migrado (Phase 2) |
| `/products/*` | Lambda + DynamoDB | Migrado (Phase 3) |
| `/orders/*` | Lambda + DynamoDB + SQS | **Migrado** |
| `/api/users/*` | Monolith | **ÚLTIMO** |

## SQS Event Flow

### Order Creation
```
1. Client → POST /orders → Orders Lambda
2. Orders Lambda saves order to DynamoDB (status: pending)
3. Orders Lambda sends ORDER_CREATED event to SQS
4. Monolith SQS Consumer receives event
5. Monolith validates user, stock, creates notification
6. (Optional) Monolith sends result back via order-results queue
```

### Status Change
```
1. Client → PATCH /orders/:id/status → Orders Lambda
2. Orders Lambda updates DynamoDB
3. Orders Lambda sends ORDER_STATUS_CHANGED event to SQS
4. Monolith creates notification, handles stock if cancelled
```

## Why SQS?

1. **Decoupling** - Lambda doesn't need to know monolith internals
2. **Reliability** - Events are persisted, processed even if monolith is down
3. **Scalability** - Multiple consumers can process events
4. **Audit trail** - All events are recorded in the queue
5. **Gradual migration** - Monolith can be replaced piece by piece

## Dead Letter Queues

Both queues have DLQs with max 3 retries. Failed events go to DLQ for manual inspection:
- `order-events-dlq.fifo` - Failed order events
- `order-results-dlq.fifo` - Failed result messages

## Next: Phase 5

Extract **Users** to Lambda. The monolith disappears completely. All functionality is now serverless.
