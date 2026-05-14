# Strangler Fig Pattern - Order Management System

Implementación completa del patrón **Strangler Fig** para migrar gradualmente un monolito a arquitectura serverless usando AWS Lambda, API Gateway, DynamoDB y SQS.

## ¿Qué es el Strangler Fig Pattern?

El patrón Strangler Fig (Higuera Estranguladora) permite migrar un sistema legacy de forma incremental, reemplazando funcionalidad pieza por pieza sin downtime. El nombre viene de las higueras que crecen alrededor de un árbol huésped hasta reemplazarlo completamente.

## Estructura del Proyecto

```
├── phase-0-monolith/                    # Monolito original (Express.js)
├── phase-1-api-gateway-notifications/   # API Gateway + Notifications Lambda
├── phase-2-reports/                     # + Reports Lambda
├── phase-3-catalog/                     # + Catalog/Products Lambda
├── phase-4-orders-sqs/                  # + Orders Lambda + SQS
├── phase-5-full-serverless/             # Monolito eliminado
└── README.md                            # Este archivo
```

## Evolución de la Arquitectura

### Phase 0: Monolito

```
┌─────────────────────────────────────────────────────┐
│              Express.js Monolith                     │
│                                                      │
│  /api/users    /api/products    /api/orders          │
│  /api/notifications    /api/reports                 │
│                                                      │
│  ┌──────────────────────────────────────────────┐   │
│  │           SQLite (in-memory)                 │   │
│  └──────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

### Phase 1: API Gateway + Notifications Lambda

```
Cliente → API Gateway
           ├── /notifications/* → Lambda + DynamoDB  ← MIGRADO
           └── /api/*           → Monolith
```

### Phase 2: + Reports Lambda

```
Cliente → API Gateway
           ├── /notifications/* → Lambda + DynamoDB
           ├── /reports/*       → Lambda (anti-corruption)  ← MIGRADO
           └── /api/*           → Monolith
```

### Phase 3: + Catalog Lambda

```
Cliente → API Gateway
           ├── /notifications/* → Lambda + DynamoDB
           ├── /reports/*       → Lambda
           ├── /products/*      → Lambda + DynamoDB  ← MIGRADO
           └── /api/*           → Monolith
```

### Phase 4: + Orders Lambda + SQS

```
Cliente → API Gateway
           ├── /notifications/* → Lambda + DynamoDB
           ├── /reports/*       → Lambda
           ├── /products/*      → Lambda + DynamoDB
           ├── /orders/*        → Lambda + DynamoDB + SQS → Monolith  ← MIGRADO
           └── /api/users/*     → Monolith
```

### Phase 5: Full Serverless

```
Cliente → API Gateway
           ├── /notifications/* → Lambda + DynamoDB
           ├── /reports/*       → Lambda
           ├── /products/*      → Lambda + DynamoDB
           ├── /orders/*        → Lambda + DynamoDB
           └── /users/*         → Lambda + DynamoDB  ← MIGRADO

Monolito: ELIMINADO
```

## Tabla de Migración

| Fase | Extraído | Patrón | Riesgo | Data Store |
|------|----------|--------|--------|------------|
| 0 | - | Monolito | - | SQLite |
| 1 | Notifications | Extracción directa | Bajo | DynamoDB |
| 2 | Reports | Anti-corruption layer | Bajo | Monolith (HTTP) |
| 3 | Catalog | Extracción + DynamoDB | Medio | DynamoDB |
| 4 | Orders | Async via SQS | Alto | DynamoDB + SQS |
| 5 | Users | Extracción directa | Bajo | DynamoDB |

## Patrones Utilizados

### 1. API Gateway as Facade
API Gateway actúa como fachada unificada. Los clientes siempre llaman a la misma URL, sin saber si el request va a Lambda o al monolito.

### 2. Anti-Corruption Layer
El Reports Lambda en Phase 2 actúa como capa de traducción entre el monolito y el nuevo sistema, permitiendo migrar sin cambiar la fuente de datos inmediatamente.

### 3. Async Communication via SQS
En Phase 4, Orders Lambda se comunica con el monolito mediante SQS, desacoplando los servicios y permitiendo procesamiento asíncrono.

### 4. Strangler Route
Cada fase agrega una nueva ruta en API Gateway que "estrangula" una parte del monolito. El catch-all route sigue enviando todo lo demás al monolito.

## Tecnologías

| Componente | Tecnología |
|------------|------------|
| Monolito | Express.js + in-memory store |
| Lambdas | Node.js 20.x |
| API Gateway | AWS API Gateway HTTP API |
| Database | AWS DynamoDB |
| Messaging | AWS SQS (FIFO + DLQ) |
| IaC | Terraform + Serverless Framework |

## Quick Start

### Phase 0 - Monolito
```bash
cd phase-0-monolith
npm install
npm start
# http://localhost:3000/health
```

### Phase 1+ - Deploy con Terraform
```bash
cd phase-1-api-gateway-notifications/terraform
terraform init
terraform plan -var="monolith_url=http://your-monolith:3000"
terraform apply -var="monolith_url=http://your-monolith:3000"
```

### Phase 1+ - Deploy con Serverless Framework
```bash
cd phase-1-api-gateway-notifications
export MONOLITH_URL=http://your-monolith:3000
serverless deploy
```

## Endpoints (todos los phases)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| GET | `/users` | List users |
| POST | `/users` | Create user |
| GET | `/users/:id` | Get user |
| PUT | `/users/:id` | Update user |
| DELETE | `/users/:id` | Delete user |
| GET | `/users/:id/orders` | User order history |
| GET | `/products` | List products |
| POST | `/products` | Create product |
| GET | `/products/:id` | Get product |
| PUT | `/products/:id` | Update product |
| PATCH | `/products/:id/stock` | Update stock |
| DELETE | `/products/:id` | Delete product |
| GET | `/products/categories` | Get categories |
| GET | `/orders` | List orders |
| POST | `/orders` | Create order |
| GET | `/orders/:id` | Get order |
| PATCH | `/orders/:id/status` | Update status |
| DELETE | `/orders/:id` | Delete order |
| GET | `/orders/stats` | Order statistics |
| GET | `/notifications` | List notifications |
| POST | `/notifications` | Create notification |
| GET | `/notifications/:id` | Get notification |
| PATCH | `/notifications/:id/status` | Update status |
| DELETE | `/notifications/:id` | Delete notification |
| GET | `/notifications/stats` | Notification stats |
| GET | `/reports/dashboard` | Dashboard data |
| GET | `/reports/sales` | Sales report |
| GET | `/reports/products` | Product report |
| GET | `/reports/users` | User report |
| GET | `/reports/notifications` | Notification report |
| GET | `/reports/low-stock` | Low stock products |

## Principios del Strangler Fig Pattern

1. **Nunca reescribas desde cero** - Migra incrementalmente
2. **API Gateway como fachada** - Los clientes no notan el cambio
3. **Empieza por lo más independiente** - Notificaciones primero
4. **Cada fase es reversible** - Cambia el routing en API Gateway
5. **Zero downtime** - El sistema siempre está disponible
6. **Monolito se achica** - Cada fase reduce el monolito
7. **Eventual consistency** - Usa SQS para desacoplar

## Referencias

- [Strangler Fig Pattern - Martin Fowler](https://martinfowler.com/bliki/StranglerFigApplication.html)
- [AWS Strangler Pattern](https://docs.aws.amazon.com/prescriptive-guidance/latest/modernization-strategies/strangler-pattern.html)
- [Building the Strangler Fig Pattern on AWS](https://aws.amazon.com/blogs/architecture/strangler-fig-pattern/)
