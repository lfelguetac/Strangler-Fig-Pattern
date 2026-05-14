# Phase 5: Full Serverless - Monolith Eliminated

The monolith is gone. All functionality has been extracted to Lambda functions. API Gateway routes everything to the appropriate Lambda.

## Architecture

```
                                    ┌─────────────────────────────────────────┐
                                    │          API Gateway (fachada)          │
                                    │                                         │
Cliente ───────────────────────────►│  /notifications/*  → Lambda + DynamoDB  │
                                    │  /reports/*        → Lambda             │
                                    │  /products/*       → Lambda + DynamoDB  │
                                    │  /orders/*         → Lambda + DynamoDB  │
                                    │  /users/*          → Lambda + DynamoDB  │
                                    └────────────┬────────────────────────────┘
                                                 │
                    ┌────────────────────────────┼────────────────────────────┐
                    │                            │                            │
          ┌─────────▼─────────┐        ┌────────▼────────┐         ┌─────────▼─────────┐
          │  Notifications λ  │        │   Reports λ     │         │   Catalog λ        │
          │  + DynamoDB       │        │                 │         │  + DynamoDB        │
          │                   │        │  - Dashboard    │         │                    │
          │  - CRUD           │        │  - Sales        │         │  - CRUD            │
          │  - Send pending   │        │  - Products     │         │  - Categories      │
          │  - Stats          │        │  - Users        │         │  - Stock mgmt      │
          └───────────────────┘        │  - Low stock    │         └────────────────────┘
                                       └─────────────────┘

                    ┌────────────────────────────┐         ┌────────────────────────┐
                    │        Orders λ             │         │       Users λ          │
                    │       + DynamoDB            │         │      + DynamoDB        │
                    │                            │         │                        │
                    │  - Create order            │         │  - CRUD                │
                    │  - Update status           │         │  - Order history       │
                    │  - Get stats               │         │                        │
                    └────────────────────────────┘         └────────────────────────┘
```

## Routing Table - COMPLETE

| Path | Target | Status |
|------|--------|--------|
| `/notifications/*` | Lambda + DynamoDB | Migrado (Phase 1) |
| `/reports/*` | Lambda | Migrado (Phase 2) |
| `/products/*` | Lambda + DynamoDB | Migrado (Phase 3) |
| `/orders/*` | Lambda + DynamoDB | Migrado (Phase 4) |
| `/users/*` | Lambda + DynamoDB | **Migrado (Phase 5)** |
| ~~`/api/*`~~ | ~~Monolith~~ | **ELIMINADO** |

## Migration Summary

| Phase | Extracted | Pattern | Time |
|-------|-----------|---------|------|
| 0 | Monolith | - | - |
| 1 | Notifications | Direct extraction | Low risk |
| 2 | Reports | Anti-corruption layer | Low risk |
| 3 | Catalog | Direct extraction + DynamoDB | Medium risk |
| 4 | Orders | Async via SQS | High risk |
| 5 | Users | Direct extraction | Low risk |

## Benefits Achieved

1. **Independent scaling** - Each service scales based on its own load
2. **Independent deployment** - Deploy notifications without touching orders
3. **Technology flexibility** - Each Lambda can use different runtimes
4. **Cost optimization** - Pay per request, no idle servers
5. **Resilience** - Failure in one service doesn't cascade
6. **Team autonomy** - Different teams can own different services

## What Happened to the Monolith?

The monolith was gradually "strangled":
- Phase 1: Lost notifications (~15% of code)
- Phase 2: Lost reports (~10% of code)
- Phase 3: Lost products (~20% of code)
- Phase 4: Lost orders (~30% of code)
- Phase 5: Lost users (~25% of code)
- **Result**: Monolith deleted, zero downtime migration

## Lessons Learned

1. **Start with the most independent service** - Notifications had no dependencies
2. **Use API Gateway as facade** - Clients never knew about the migration
3. **SQS for complex integrations** - Orders needed async communication
4. **Anti-corruption layer** - Reports Lambda bridged old and new
5. **Each phase is reversible** - Just change API Gateway routing
