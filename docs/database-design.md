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

## Phase 2 tables

Catalog taxonomy and products. Stock, pricing history and promotions come later.

```mermaid
erDiagram
    CATEGORY {
        bigint id PK
        string name
        string slug UK
        text description
        string image_url
        bigint parent_id FK
        bool is_active
        int ordering
    }
    BRAND {
        bigint id PK
        string name
        string slug UK
        text description
        string logo_url
        bool is_active
    }
    PRODUCT {
        bigint id PK
        bigint seller_id FK
        bigint category_id FK
        bigint brand_id FK
        string name
        string slug UK
        string sku
        string short_description
        text description
        decimal price
        decimal compare_at_price
        string currency
        string status
        bool is_featured
    }
    PRODUCT_IMAGE {
        bigint id PK
        bigint product_id FK
        string image_url
        string alt_text
        bool is_primary
        int ordering
    }
    CATEGORY ||--o{ CATEGORY : "parent of"
    CATEGORY ||--o{ PRODUCT : "classifies"
    BRAND ||--o{ PRODUCT : "labels"
    PRODUCT ||--o{ PRODUCT_IMAGE : "has"
    USER ||--o{ PRODUCT : "sold by"
```

Key rules:

- `category.parent_id` — self-FK, cascade; cycles rejected in the service layer.
- `product.seller_id` → `accounts_user`; seller role enforced by services
  (`limit_choices_to` in the admin form only).
- `product.category_id` — `PROTECT` (cannot drop a category with products).
- `product.brand_id` — `SET_NULL` (deleting a brand keeps the product).
- `UNIQUE (seller_id, sku)` — SKU uniqueness per seller, not globally.
- `CHECK price > 0` and `CHECK compare_at_price IS NULL OR compare_at_price >= price`.
- `product.slug` globally unique for URL lookups; images ordered, one primary.



Product/variant/listing/inventory, orders/order-items with price snapshots,
payments/payment-transactions, refunds, commissions and settlements are designed
in the phases that introduce them. See `docs/architecture.md` and each phase note.

## Conventions

- `BigAutoField` primary keys.
- `DecimalField(max_digits=12, decimal_places=2)` for money (currency handled explicitly later).
- UTC storage (`USE_TZ = True`).
- Indexes on foreign keys and frequently filtered/sorted columns, added per phase.
