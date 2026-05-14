# Phase 0: Monolith

Order Management System - Monolithic application before applying the Strangler Fig pattern.

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    Express.js                        │
│  ┌──────────┬──────────┬────────┬────────────────┐  │
│  │ /users   │/products │/orders │/notifications  │  │
│  └────┬─────┴────┬─────┴───┬────┴───────┬────────┘  │
│       │          │         │            │           │
│  ┌────┴──────────┴─────────┴────────────┴───────┐   │
│  │              Services Layer                  │   │
│  │  UserService │ ProductService │ OrderService │   │
│  └────────────────────────┬─────────────────────┘   │
│                           │                         │
│                    ┌──────┴──────┐                  │
│                    │  SQLite DB  │                  │
│                    │  (in-memory)│                  │
│                    └─────────────┘                  │
└─────────────────────────────────────────────────────┘
```

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| GET | `/api/users` | List all users |
| GET | `/api/users/:id` | Get user by ID |
| POST | `/api/users` | Create user |
| PUT | `/api/users/:id` | Update user |
| DELETE | `/api/users/:id` | Delete user |
| GET | `/api/users/:id/orders` | Get user order history |
| GET | `/api/products` | List all products |
| GET | `/api/products/categories` | Get product categories |
| GET | `/api/products/:id` | Get product by ID |
| POST | `/api/products` | Create product |
| PUT | `/api/products/:id` | Update product |
| PATCH | `/api/products/:id/stock` | Update product stock |
| DELETE | `/api/products/:id` | Delete product |
| GET | `/api/orders` | List all orders |
| GET | `/api/orders/stats` | Get order statistics |
| GET | `/api/orders/:id` | Get order with items |
| POST | `/api/orders` | Create order |
| PATCH | `/api/orders/:id/status` | Update order status |
| DELETE | `/api/orders/:id` | Delete order |
| GET | `/api/notifications` | List all notifications |
| GET | `/api/notifications/stats` | Get notification stats |
| GET | `/api/notifications/pending/send` | Send pending notifications |
| POST | `/api/notifications` | Create notification |
| PATCH | `/api/notifications/:id/status` | Update notification status |
| DELETE | `/api/notifications/:id` | Delete notification |
| GET | `/api/reports/dashboard` | Get dashboard data |
| GET | `/api/reports/sales` | Get sales report |
| GET | `/api/reports/products` | Get product report |
| GET | `/api/reports/users` | Get user report |
| GET | `/api/reports/notifications` | Get notification report |
| GET | `/api/reports/low-stock` | Get low stock products |

## Run

```bash
npm install
npm start          # Production
npm run dev        # Development with hot reload
npm test           # Run tests
```

## Next: Phase 1

In Phase 1, we'll:
1. Put API Gateway in front of the monolith as a unified facade
2. Extract the **Notifications** functionality into a Lambda function
3. Route `/notifications/*` to Lambda, everything else to the monolith
