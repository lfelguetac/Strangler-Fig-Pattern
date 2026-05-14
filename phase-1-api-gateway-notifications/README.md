# Phase 1: API Gateway + Notifications Lambda

First step in the Strangler Fig pattern. API Gateway acts as a unified facade, routing `/notifications/*` to a Lambda function while everything else goes to the monolith.

## Architecture

```
                                    ┌─────────────────────────────────────────┐
                                    │          API Gateway (fachada)          │
                                    │                                         │
Cliente ───────────────────────────►│  /notifications/*  → Lambda             │
                                    │  /api/*            → Monolith (HTTP)    │
                                    └────────────┬────────────────────────────┘
                                                 │
                              ┌──────────────────┴──────────────────┐
                              │                                     │
                    ┌─────────▼─────────┐               ┌───────────▼──────────┐
                    │  Notifications λ  │               │     Monolito         │
                    │  + DynamoDB       │               │  /api/users          │
                    │                   │               │  /api/products       │
                    │  - CRUD           │               │  /api/orders         │
                    │  - Send pending   │               │  /api/reports        │
                    │  - Stats          │               │                      │
                    └───────────────────┘               └──────────────────────┘
```

## Routing Table

| Path | Target | Status |
|------|--------|--------|
| `/notifications/*` | Lambda + DynamoDB | **Migrado** |
| `/api/users/*` | Monolith | Original |
| `/api/products/*` | Monolith | Original |
| `/api/orders/*` | Monolith | Original |
| `/api/reports/*` | Monolith | Original |

## Why Notifications First?

1. **Más independiente** - No tiene dependencias críticas con otros módulos
2. **Sin transacciones distribuidas** - CRUD simple
3. **Fácil de probar** - Se puede validar en paralelo con el monolito
4. **Bajo riesgo** - Si falla, no bloquea el flujo principal de pedidos

## Deploy

### Terraform
```bash
cd terraform
terraform init
terraform plan -var="monolith_url=http://your-monolith-url:3000"
terraform apply -var="monolith_url=http://your-monolith-url:3000"
```

### Serverless Framework
```bash
export MONOLITH_URL=http://your-monolith-url:3000
serverless deploy
```

## Monolith Changes

- Removed `/api/notifications` route
- Removed `notificationService` dependency from `orderService`
- Order creation no longer creates notifications directly (will use SQS in Phase 4)

## Next: Phase 2

Extract **Reports** functionality to Lambda. Reports are stateless read-only operations, making them ideal for the next extraction.
