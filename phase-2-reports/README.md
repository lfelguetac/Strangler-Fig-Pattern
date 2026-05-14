# Phase 2: Reports Lambda

Second extraction. Reports are stateless read-only operations that query the monolith's data. The Reports Lambda acts as a facade, fetching data from the monolith and transforming it.

## Architecture

```
                                    ┌─────────────────────────────────────────┐
                                    │          API Gateway (fachada)          │
                                    │                                         │
Cliente ───────────────────────────►│  /notifications/*  → Lambda + DynamoDB  │
                                    │  /reports/*        → Lambda (fetches    │
                                    │                      from monolith)     │
                                    │  /api/*            → Monolith (HTTP)    │
                                    └────────────┬────────────────────────────┘
                                                 │
                     ┌───────────────────────────┼────────────────────────┐
                     │                           │                        │
           ┌─────────▼─────────┐        ┌────────▼────────┐    ┌──────────▼──────────┐
           │  Notifications λ  │        │   Reports λ     │    │     Monolito        │
           │  + DynamoDB       │        │                 │    │  /api/users         │
           │                   │        │  - Dashboard    │    │  /api/products      │
           │  - CRUD           │        │  - Sales        │    │  /api/orders ──┐    │
           │  - Send pending   │        │  - Products     │    │  /api/reports  │    │
           │  - Stats          │        │  - Users        │    │                │    │
           └─────────▲─────────┘        └─────────────────┘    └───────┬────────┘    │
                     │                                                  │           │
                     │   notificationBridge                             │           │
                     │   (HTTP POST via API Gateway)                    │           │
                     └──────────────────────────────────────────────────┘           │
                                                                                    │
                              orderService ─────────────────────────────────────────┘
```

## Routing Table

| Path | Target | Status |
|------|--------|--------|
| `/notifications/*` | Lambda + DynamoDB | Migrado (Phase 1) |
| `/reports/*` | Lambda (proxy to monolith) | **Migrado** |
| `/api/users/*` | Monolith | Original |
| `/api/products/*` | Monolith | Original |
| `/api/orders/*` | Monolith | Original |

## Notification Bridge (Phases 1-3)

El `notificationBridge` (introducido en Phase 1) sigue activo aquí. Cuando el monolito crea o actualiza órdenes, las notificaciones se envían vía HTTP al API Gateway:

```
orderService → notificationBridge → API Gateway → Notifications Lambda → DynamoDB
```

Esto asegura que las notificaciones funcionen durante toda la migración. En Phase 4, se reemplaza por SQS.

## Why Reports Second?

1. **Sin estado** - Solo lectura, no modifica datos
2. **Fácil rollback** - Si falla, solo los reportes se ven afectados
3. **Patrón anti-corruption layer** - El Lambda traduce entre el monolito y el nuevo formato
4. **Prepara para DynamoDB** - En fases futuras, los reports leerán directamente de DynamoDB

## Pattern: Anti-Corruption Layer

The Reports Lambda in this phase uses the **Anti-Corruption Layer** pattern:

```
Reports Lambda → HTTP → Monolith → Transform → Response
```

This allows us to:
- Extract the endpoint without changing the data source
- Gradually migrate data to DynamoDB
- Keep the monolith as the source of truth during migration

## Next: Phase 3

Extract **Catalog/Products** to Lambda. Products are read-intensive and will benefit from DynamoDB's low-latency reads.
