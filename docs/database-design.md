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

Catalog taxonomy and products. Stock arrives in Phase 4; automatic promotions and
cart coupons arrive in Phase 7.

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

## Phase 3 tables

Seller storefront profiles. Products already point at the user, not the profile, so
approval never rewrites catalog foreign keys.

```mermaid
erDiagram
    SELLER_PROFILE {
        bigint id PK
        bigint user_id FK,UK
        string store_name
        string slug UK
        string tagline
        text description
        string logo_url
        string support_email
        string phone
        string status
        datetime approved_at
    }
    USER ||--|| SELLER_PROFILE : "owns"
    USER ||--o{ PRODUCT : "sells"
```

Key rules:

- `seller_profile.user_id` — one-to-one with `accounts_user`; a user has at most one
  store. Deleting the user cascades the profile (and their products).
- `status` is `pending | approved | suspended | rejected`; new applications start
  `pending`. An admin decision sets `approved_at` and, on approval, promotes the
  user's role to `seller` in the same transaction.
- `slug` is globally unique for store URLs; collisions return a field-level `400`.
- Suspension/rejection archives the store's `active` products (status → `archived`)
  in the same transaction; approval does not un-archive them automatically.
- Seller accounts get an approved profile automatically via a signal; the data
  migration backfills sellers created before Phase 3.

## Phase 4 tables

Per-product stock plus an append-only movement ledger. Order/payment tables arrive
in later phases.

```mermaid
erDiagram
    INVENTORY {
        bigint id PK
        bigint product_id FK,UK
        int quantity
        int reserved_quantity
        int low_stock_threshold
        bool track_inventory
        bool allow_backorder
        datetime created_at
        datetime updated_at
    }
    STOCK_MOVEMENT {
        bigint id PK
        bigint product_id FK
        string movement_type
        int quantity_delta
        int reserved_delta
        int quantity_after
        int reserved_after
        string note
        bigint created_by_id FK
        datetime created_at
    }
    PRODUCT ||--|| INVENTORY : "tracks"
    PRODUCT ||--o{ STOCK_MOVEMENT : "logs"
    USER ||--o{ STOCK_MOVEMENT : "acted by"
```

Key rules:

- `inventory.product_id` — one-to-one with `catalog_product`; a signal creates the
  row for new products and a data migration backfilled existing ones. Deleting a
  product cascades its inventory and movements.
- `CHECK quantity >= 0` and `CHECK reserved_quantity >= 0`, plus
  `inventory_reserved_lte_quantity_unless_backorder`: reserved units may exceed
  on-hand stock only when `allow_backorder` is true.
- `reserved_quantity` is maintained by services (`reserve_stock` / `release_stock`),
  never by API input, so carts/orders can hold stock atomically with row locks.
- `stock_movement` is append-only: each restock, adjustment, reservation, release,
  and later sale/return writes a row with deltas and post-change snapshots.
  `created_by_id` is `SET_NULL` so deleting a user keeps the audit trail.
- Availability and status are derived at read time (`quantity - reserved_quantity`,
  threshold comparison); they are not stored, so they cannot drift from the counters.
- Index on `(product_id, created_at DESC)` supports recent-movement views.

## Phase 6 tables

One open cart per user, one line per product, and a per-user product wishlist.

```mermaid
erDiagram
    CART {
        bigint id PK
        bigint user_id FK,UK
        bigint coupon_id FK
        datetime coupon_applied_at
        datetime created_at
        datetime updated_at
    }
    CART_ITEM {
        bigint id PK
        bigint cart_id FK
        bigint product_id FK
        int quantity
        int reserved_quantity
        datetime created_at
        datetime updated_at
    }
    WISHLIST_ITEM {
        bigint id PK
        bigint user_id FK
        bigint product_id FK
        datetime created_at
    }
    USER ||--|| CART : "owns"
    CART ||--o{ CART_ITEM : "contains"
    PRODUCT ||--o{ CART_ITEM : "added as"
    USER ||--o{ WISHLIST_ITEM : "saves"
    PRODUCT ||--o{ WISHLIST_ITEM : "saved as"
    COUPON ||--o{ CART : "applied to"
```

Key rules:

- `cart.user_id` is unique one-to-one; deleting the user cascades their cart and
  lines. `cart_item` has a unique `(cart_id, product_id)` constraint and
  `CHECK quantity >= 1`; the API caps quantity at 99.
- `cart_item.reserved_quantity` records how many of that line's units are held in
  inventory. It must not exceed `quantity`, which is enforced with a check
  constraint. Inventory rows themselves also constrain reservations.
- Cart lines cascade with the cart and product. Reservations are explicitly released
  by services before deleting a line; product/cart deletion is not the normal path.
- `wishlist_item` has a unique `(user_id, product_id)` constraint and an index on
  `(user_id, created_at DESC)`. Deleting either side removes the saved row.
- `cart.coupon_id` is `SET_NULL`; `coupon_applied_at` records when the customer
  applied it. Cart services clear both fields when the cart becomes empty, and a
  coupon that no longer qualifies is reported through `coupon_message`.
- Cart responses calculate totals from the current product price, active promotions
  and the applied coupon. Checkout copies those values onto immutable order lines
  (Phase 8); later catalog/promotion changes do not rewrite order history.

## Phase 7 tables

Admin-curated automatic promotions and cart-level coupons. Promotions can target
the whole store, one product, category, brand or seller; coupons are explicit codes
applied to a cart.

```mermaid
erDiagram
    PROMOTION {
        bigint id PK
        string name
        string slug UK
        text description
        string discount_type
        decimal value
        string scope
        bigint product_id FK
        bigint category_id FK
        bigint brand_id FK
        bigint seller_id FK
        datetime starts_at
        datetime ends_at
        bool is_active
        int priority
        datetime created_at
        datetime updated_at
    }
    COUPON {
        bigint id PK
        string code UK
        string description
        string discount_type
        decimal value
        string currency
        decimal min_order_amount
        decimal max_discount_amount
        datetime starts_at
        datetime ends_at
        bool is_active
        datetime created_at
        datetime updated_at
    }
    PRODUCT ||--o{ PROMOTION : "targeted by"
    CATEGORY ||--o{ PROMOTION : "targeted by"
    BRAND ||--o{ PROMOTION : "targeted by"
    USER ||--o{ PROMOTION : "seller target"
    COUPON ||--o{ CART : "applied to"
```

Key rules:

- `promotion_scope_target_matches` enforces exactly one target for `product`,
  `category`, `brand` and `seller` scopes, and no targets for `all`.
- `promotion_value_positive` and `promotion_percentage_lte_100` validate discounts;
  the coupon table has equivalent value, minimum-order and maximum-discount checks.
  Both tables use `CHECK ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at`.
- `promotion.slug` is unique for admin URLs; `coupon.code` is unique and normalized
  to uppercase in `save()`.
- Target FKs cascade on delete (`PRODUCT`/`CATEGORY`/`BRAND`/seller user), so a
  deleted target also removes its scoped promotions.
- Pricing is derived at read time: the best single matching promotion is applied to
  each product, then a coupon is applied to the cart subtotal after those automatic
  discounts. No calculated totals are stored.
- Indexes cover `(is_active, starts_at, ends_at)` and `(scope, is_active)` for
  promotion lookups, plus the unique coupon code.

## Phase 8 tables

Orders and immutable line snapshots. Checkout commits cart reservations and copies
product/seller/pricing data onto each line so catalog edits never rewrite history.

```mermaid
erDiagram
    ORDER {
        bigint id PK
        string number UK
        bigint user_id FK
        string status
        string payment_status
        string currency
        decimal subtotal
        decimal discount_total
        string coupon_code
        decimal coupon_discount
        decimal shipping_total
        decimal total
        string shipping_name
        string shipping_phone
        string shipping_address1
        string shipping_address2
        string shipping_city
        string shipping_state
        string shipping_postal_code
        string shipping_country
        text customer_note
        datetime placed_at
        datetime paid_at
        datetime updated_at
        datetime cancelled_at
        bigint cancelled_by_id FK
        string cancellation_reason
    }
    ORDER_ITEM {
        bigint id PK
        bigint order_id FK
        bigint product_id FK
        bigint seller_id FK
        string product_name
        string product_slug
        string sku
        string seller_name
        string image_url
        string currency
        decimal base_unit_price
        decimal unit_price
        int quantity
        decimal line_subtotal
        decimal discount_amount
        decimal line_total
        string promotion_name
        int stock_quantity
    }
    USER ||--o{ ORDER : "places"
    USER ||--o{ ORDER : "cancels"
    ORDER ||--o{ ORDER_ITEM : "contains"
    PRODUCT ||--o{ ORDER_ITEM : "snapshot of"
    USER ||--o{ ORDER_ITEM : "sold by"
```

Key rules:

- `order.number` is unique and generated as `SS-YYYYMMDD-XXXXXX`; `user` cascades
  on delete, while `cancelled_by` is `SET_NULL` so cancellation history survives.
- Check constraints keep every money total non-negative and enforce
  `coupon_discount <= discount_total`. Indexes cover `(user, -placed_at)` and
  `(status, -placed_at)`.
- `order_item` cascades with the order. `product` and `seller` are `SET_NULL`:
  removing a catalog record or seller account keeps the line and its name/SKU/price
  snapshots. `stock_quantity` records how many units this line committed so
  cancellation restocks exactly those units.
- Line prices are snapshots of the checkout-time calculation (`base_unit_price`,
  `unit_price`, `line_subtotal`, `discount_amount`, `line_total`) plus the applied
  automatic `promotion_name`; no order write endpoint accepts client pricing.
- Status transitions are enforced by `orders.services.update_status`: pending →
  confirmed/cancelled, confirmed → processing/cancelled, processing →
  shipped/cancelled, shipped → delivered. Delivered and cancelled are terminal.
- Order rows store the applied `coupon_code`/`coupon_discount` for reporting; the
  coupon FK is not retained, so deleting a coupon never alters order history.

## Phase 9 tables

Payment attempts plus an idempotent webhook ledger. Attempts reference the order
and always carry the server-priced amount; events are stored before they can
change payment or order state.

```mermaid
erDiagram
    PAYMENT {
        bigint id PK
        bigint order_id FK
        string reference UK
        string provider
        string provider_order_id
        string provider_payment_id
        decimal amount
        string currency
        string status
        string method
        string failure_code
        string failure_message
        jsonb checkout_payload
        datetime created_at
        datetime updated_at
        datetime paid_at
        datetime failed_at
        datetime cancelled_at
    }
    PAYMENT_EVENT {
        bigint id PK
        bigint payment_id FK
        string provider
        string event_id
        string event_type
        jsonb payload
        string status
        datetime created_at
        datetime processed_at
    }
    ORDER ||--o{ PAYMENT : "has attempts"
    PAYMENT ||--o{ PAYMENT_EVENT : "receives"
```

Key rules:

- `payment.reference` is unique (`PAY-...`); `order` cascades so attempts cannot
  outlive their order. Indexes cover `(order, -created_at)`,
  `(status, -created_at)` and `(provider, provider_order_id)`.
- `amount >= 0` and the currency come from the order at creation; no client amount
  is accepted. A single order can have multiple attempts after failures.
- Attempt statuses: `created`, `paid`, `failed`, `cancelled`, `refunded`. Order
  `payment_status` mirrors the customer-facing state: `unpaid`, `pending`, `paid`,
  `failed`, `refunded`.
- `payment_event` has a unique `(provider, event_id)` constraint and records
  `processed`/`ignored` outcomes. The raw payload is retained for audit but is not
  editable through the API.
- Payment transitions lock the payment and order rows inside
  `transaction.atomic`; a successful event updates `payment.paid_at`, order
  `paid_at` and confirms a pending order exactly once.
- Refunds/returns are deferred to Phase 11 and will add their own auditable flow
  rather than mutating a captured payment silently.

Product/variant/listing, refunds, commissions and settlements are designed in the
phases that introduce them. See `docs/architecture.md` and each phase note.

## Conventions

- `BigAutoField` primary keys.
- `DecimalField(max_digits=12, decimal_places=2)` for money (currency handled explicitly later).
- UTC storage (`USE_TZ = True`).
- Indexes on foreign keys and frequently filtered/sorted columns, added per phase.

## Phase 13 tables

Commission is derived once from immutable `order_item.line_total` when an order is
paid; seller rate is configured on `seller_profile.commission_rate` (percent).
Settlement batches pending commission records per seller and single currency.

```mermaid
erDiagram
    SELLER_PROFILE ||--o{ COMMISSION_RECORD : "rate applied"
    ORDER ||--o{ COMMISSION_RECORD : "has"
    ORDER_ITEM ||--|| COMMISSION_RECORD : "one per line"
    SETTLEMENT ||--o{ COMMISSION_RECORD : "batches"
    USER ||--o{ SETTLEMENT : "seller payouts"
    COMMISSION_RECORD {
        bigint id PK
        bigint order_id FK
        bigint order_item_id FK
        bigint seller_id FK
        bigint settlement_id FK
        decimal gross_amount
        decimal commission_rate
        decimal commission_amount
        decimal seller_earning
        string status
    }
    SETTLEMENT {
        bigint id PK
        bigint seller_id FK
        string reference UK
        string status
        string currency
        decimal gross_amount
        decimal commission_amount
        decimal seller_earning
        datetime paid_at
    }
```

Key rules:

- `commission_rate` is a percent on `seller_profile`; default 10.00.
- Commission is `gross_amount * rate / 100` (rounded half-up to 2 decimals);
  `seller_earning = gross - commission`. It is never accepted from client input.
- Existing paid/refunded order lines are backfilled by the phase 13 data migration so
  historical orders appear in seller/admin commission views.
- A refund marks only pending, unsettled records `refunded`; settled history is immutable.
- Settlements are created from pending, unsettled records for one seller/currency and
  become `paid` with an audit timestamp/note, which marks their records `settled`.
