# Database Design

Primary database: **PostgreSQL 16**. Money uses `DecimalField` (never floats).
All tables carry `created_at` / `updated_at` where relevant and use foreign-key,
unique and check constraints.

## Phase 1 tables

`accounts_user` is the custom, email-based user. `accounts_profile` is a 1:1
extension auto-created by a signal. simplejwt adds `token_blacklist_*` tables.

```mermaid
erDiagram
    USER {
        bigint id PK
        string email UK
        string password
        string first_name
        string last_name
        string role "customer|seller|admin"
        bool is_email_verified
        bool is_staff
        bool is_superuser
        bool is_active
        datetime date_joined
        datetime last_login
    }
    PROFILE {
        bigint id PK
        bigint user_id FK
        string full_name
        string phone
        string avatar_url
        datetime created_at
        datetime updated_at
    }
    USER ||--|| PROFILE : has
```

- `accounts_user.email` — unique, and `USERNAME_FIELD` (no `username` column).
- `accounts_user.role` — `customer` (default), `seller`, `admin`.
- `accounts_profile` — optional display name, phone, avatar; created on user save.
- `token_blacklist_outstandingtoken` / `token_blacklist_blacklistedtoken` — managed
  by simplejwt; enable refresh rotation and server-side logout.

## Future (per phase)

Product/variant/listing/inventory, orders/order-items with price snapshots,
payments/payment-transactions, refunds, commissions and settlements are designed
in the phases that introduce them. See `docs/architecture.md` and each phase note.

## Conventions

- `BigAutoField` primary keys.
- `DecimalField(max_digits=12, decimal_places=2)` for money (currency handled explicitly later).
- UTC storage (`USE_TZ = True`).
- Indexes on foreign keys and frequently filtered/sorted columns, added per phase.
