# Database Design

Primary database: **PostgreSQL 16**. Money uses `DecimalField` (never floats).
All tables carry `created_at` / `updated_at` where relevant and use foreign-key,
unique and check constraints.

## Phase 0 tables

Only the custom user model is introduced now (before the first migration, because
changing `AUTH_USER_MODEL` later is painful). Full auth tables arrive in Phase 1.

```mermaid
erDiagram
    USER {
        bigint id PK
        string username UK
        string email UK
        string password
        string role "customer|seller|admin"
        bool is_staff
        bool is_active
        datetime date_joined
    }
```

- `accounts_user.email` — unique.
- `accounts_user.role` — `customer` (default), `seller`, `admin`.
- Inherited `AbstractUser` columns: `username` (unique), `password` (hashed),
  `first_name`, `last_name`, `is_staff`, `is_superuser`, `is_active`,
  `date_joined`, `last_login`.

## Future (per phase)

Product/variant/listing/inventory, orders/order-items with price snapshots,
payments/payment-transactions, refunds, commissions and settlements are designed
in the phases that introduce them. See `docs/architecture.md` and each phase note.

## Conventions

- `BigAutoField` primary keys.
- `DecimalField(max_digits=12, decimal_places=2)` for money (currency handled explicitly later).
- UTC storage (`USE_TZ = True`).
- Indexes on foreign keys and frequently filtered/sorted columns, added per phase.
