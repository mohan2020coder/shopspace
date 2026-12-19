# API Documentation

Base URL (development): `http://localhost:8000`

Interactive docs:
- Swagger UI: `http://localhost:8000/api/docs/`
- OpenAPI schema (JSON/YAML): `http://localhost:8000/api/schema/`

## Health

### GET /api/health/

Readiness probe for the API and its dependencies. Used by Docker/monitoring and
as a stack smoke test.

Response `200 OK` (healthy):

```json
{
  "status": "ok",
  "services": { "api": "ok", "database": "ok", "redis": "ok" }
}
```

Response `503 Service Unavailable` (degraded): same shape with
`"status": "degraded"` and the failing service showing `"error: ..."`.

## Authentication

Email is the login identifier (there is no username). Access tokens go in the
`Authorization: Bearer <access>` header. Access tokens live 15 minutes; refresh
tokens 7 days and are rotated (old refresh tokens are blacklisted).

### POST /api/auth/register/
Create a customer account. Returns tokens and the user; sends a verification email.

```json
{ "email": "a@b.com", "password": "Secret123!", "password_confirm": "Secret123!",
  "first_name": "Ada", "last_name": "Lovelace" }
```

`201` → `{ "access", "refresh", "user": { ..., "role": "customer", "is_email_verified": false } }`.
`400` on weak/mismatched password or duplicate email.

### POST /api/auth/login/
```json
{ "email": "a@b.com", "password": "Secret123!" }
```
`200` → `{ "access", "refresh", "user": { ... } }`. `401` on bad credentials.

### POST /api/auth/token/refresh/
```json
{ "refresh": "<token>" }
```
`200` → `{ "access", "refresh" }` (rotated). Blacklisted/invalid refresh → `401`.

### POST /api/auth/logout/
Auth required. Body `{ "refresh": "<token>" }`. Blacklists the refresh token.
`205 No Content`.

### GET /api/auth/profile/  ·  PATCH /api/auth/profile/
Auth required. Returns the current user with nested `profile`. `PATCH` accepts
`first_name`, `last_name`, and profile fields `full_name`, `phone`, `avatar_url`.

### POST /api/auth/verify-email/
```json
{ "token": "<signed token>" }
```
`200` → `{ "detail": "Email verified." }`; invalid/expired → `400`.

### POST /api/auth/resend-verification/
Auth required. Sends a fresh verification link to the current user's email.

### POST /api/auth/password-reset/
```json
{ "email": "a@b.com" }
```
Always `200` with a generic message (does not reveal whether the email exists).

### POST /api/auth/password-reset/confirm/
```json
{ "uid": "<uidb64>", "token": "<token>",
  "new_password": "NewSecret123!", "new_password_confirm": "NewSecret123!" }
```
`200` → `{ "detail": "Password has been reset." }`; invalid link → `400`.

## Sellers

Store profiles for marketplace sellers. Reads are public but only `approved`
stores are exposed; admins see every status. Applying never changes the account
role by itself — approval promotes `customer` → `seller`.

- `GET /api/sellers/` — approved stores. Admins see all statuses.
- `GET /api/sellers/{slug}/` — store detail (includes `products_count` and owner
  summary). Pending/suspended/rejected stores return `404` to the public.
- `POST /api/sellers/apply/` — authenticated customer. Body: `store_name`
  (required), optional `slug`, `tagline`, `description`, `logo_url`,
  `support_email`, `phone`. Creates a `pending` store; a second application while
  pending returns `400 detail`. Re-applying after rejection updates the store back
  to `pending`.
- `GET /api/sellers/me/` — seller only. Returns the caller's store, creating an
  approved profile if one is missing.
- `PATCH /api/sellers/me/` — seller only. Updates the editable store fields. The
  `status` field is ignored here; sellers cannot self-approve.
- `PATCH /api/sellers/{slug}/manage/` — admin. Updates store fields and/or
  `status=pending|approved|suspended|rejected`.
  - `approved`: sets `approved_at` and promotes the owner to `seller`.
  - `suspended` / `rejected`: archives the store's active products; suspension
    keeps the `seller` role so the owner can still sign in and see the store.
- Public store slugs are unique; collisions return `400 slug`.

## Catalog

Public read endpoints require no authentication and expose only active records.
Admins (JWT with role `admin` or superuser) see inactive/draft records and can write
everything. Approved sellers can write only their own products. List responses for
products are paginated.

### Categories

- `GET /api/categories/` — active categories (flat). Filters: `parent=root`, or
  `parent=<slug>`. Admins see all.
- `GET /api/categories/tree/` — active categories nested as roots with `children`.
- `GET /api/categories/{slug}/` — category detail (includes `children_count`).
- `POST /api/categories/` — admin. Body: `name` (required), optional `slug`,
  `description`, `image_url`, `parent` (slug), `is_active`, `ordering`.
- `PATCH /api/categories/{slug}/` — admin. Reparenting rejects self/descendant
  cycles (`400 parent`).
- `DELETE /api/categories/{slug}/` — admin. `400` if the category still has
  subcategories or products.

Slugs are generated from `name` when omitted; collisions get `-2`, `-3`, … An
explicit `slug` that already exists returns `400`.

### Brands

- `GET /api/brands/` — active brands. Admins see all.
- `GET /api/brands/{slug}/` — brand detail.
- `POST /api/brands/` — admin. Body: `name` (required), optional `slug`,
  `description`, `logo_url`, `is_active`.
- `PATCH`/`DELETE /api/brands/{slug}/` — admin. Deleting a brand clears
  `Product.brand` (products remain).

### Products

- `GET /api/products/` — active products, paginated (`count`, `results`,
  `page_size` up to 100). Query params:
  - `category=<slug>` (includes descendant categories)
  - `brand=<slug>`
  - `q=<text>` (name, descriptions, SKU)
  - `min_price`, `max_price`
  - `featured=true|false`
  - `seller=<user id>`
  - `ordering=price|-price|name|-name|created_at|-created_at|updated_at|-updated_at`
  - `status=draft|active|archived` (admins only; ignored for public)
  - `mine=true` (sellers only; lists the caller's products, including drafts)
- `GET /api/products/{slug}/` — full detail (images, seller, category, brand).
  Drafts/archived return `404` to the public, but a seller can read their own.
- `POST /api/products/` — admin or approved seller. Body example:

```json
{
  "seller": 2,
  "category": "audio",
  "brand": "acme",
  "name": "Acme Wireless Headphones",
  "sku": "ACM-WH-100",
  "short_description": "Over-ear wireless headphones",
  "description": "…",
  "price": "2499.00",
  "compare_at_price": "3499.00",
  "currency": "INR",
  "status": "active",
  "is_featured": true,
  "images": [
    { "image_url": "https://…/1.jpg", "alt_text": "front", "is_primary": true }
  ]
}
```

- `PATCH /api/products/{slug}/` — admin or the owning seller. Send `images` to
  replace the whole set; omit to keep existing images. `400` on duplicate SKU for
  the same seller, price `<= 0`, or `compare_at_price < price`.
- `DELETE /api/products/{slug}/` — admin or the owning seller (cascades images).

Sellers omit `seller` when creating a product: the server injects their account and
ignores any other seller id. Sellers attempting to modify another seller's product
receive `403` (active) or `404` (non-visible). Admins must provide `seller` when
creating a product and may reassign it.

Product approval workflow (multi-vendor safety): product `status` is one of
`draft`, `pending`, `active`, `rejected`, `archived`. Approved sellers can create
products but cannot publish them: seller writes may set only `draft`, `pending` or
`archived`; requesting `active`/`rejected` (or editing an `active` product) is
rejected and/or routed back to `pending` for admin review. Only admins can set
`active` (approve/publish) or `rejected`. Public catalog and storefront expose
`active` products only.

`is_featured` is admin-curated. Products created by sellers are always stored with
`is_featured=false`, and seller updates cannot change it. Admins can toggle the flag
through `PATCH /api/products/{slug}/` or from the admin portal's Catalog page. The
storefront home page shows up to eight active featured products.

List items include `category`/`brand` summaries, `seller_email`,
`primary_image`, `stock_status`, `available_quantity`, `effective_price`,
`discount_amount`, `discount_percent` and a `promotion` summary; detail adds
`images`, `seller`, `short_description`, `description` and timestamps. `price`
remains the base list price; use `effective_price` for the current sale price.

## Inventory

Stock is tracked per product. Reads are available to admins and any seller
(sellers see their own products only); writes are limited to admins and **approved**
sellers (own products only). `available_quantity` is `quantity - reserved_quantity`
floored at zero; `stock_status` is one of `in_stock`, `low_stock`, `out_of_stock`
or `backorder`. Inventory rows are created automatically with each product (0
units), and `reserved_quantity` is changed only by services, not the API.

- `GET /api/inventory/` — inventory list (not paginated). Admin filters:
  - `q=<text>` (product name or SKU)
  - `low_stock=true` — tracked, available greater than zero but at or below the
    product's threshold
  - `out_of_stock=true` — tracked, no available units, backorders not allowed
  - `backorder=true` — tracked, no available units, backorders allowed
  - `seller=<user id>` (admin only)
  - `ordering=quantity|-quantity|available|-available|updated_at|-updated_at|product__name|-product__name`
- `GET /api/inventory/{product_slug}/` — inventory for one product (looked up by
  product slug).
- `PATCH /api/inventory/{product_slug}/` — admin or owning approved seller. Body:
  optional `quantity`, `low_stock_threshold`, `track_inventory`,
  `allow_backorder`, `note`. `quantity` cannot be negative, and cannot drop below
  `reserved_quantity` unless `allow_backorder=true`. Positive/negative changes are
  recorded as `restock`/`adjustment` movements.
- `POST /api/inventory/{product_slug}/adjust/` — same permissions. Body:
  `{ "quantity_delta": -3, "reason": "Damaged units" }`. The delta must be non-zero,
  the resulting stock cannot be negative, and it cannot fall below reserved stock
  unless backorders are allowed.

Responses include the product summary (`name`, `slug`, `sku`, `seller_email`,
`category`), stock counters, flags, `stock_status` and timestamps. The API never
accepts `reserved_quantity`; reservation/release are service calls used by the
cart, and later by order flows.

## Cart

All cart endpoints require an authenticated user. Each user has one open cart.
Adding a product reserves stock immediately through the inventory service; quantity
changes reserve/release only the difference, and removing/clearing releases the
units still held by those lines. Inactive products cannot be added. Cart line
quantities are limited to `1..99`, and a product can appear only once per cart.

- `GET /api/cart/` — returns the caller's cart, creating an empty one if needed.
- `DELETE /api/cart/` — removes every line and releases all held stock. `204`.
- `POST /api/cart/items/` — add a product (or increase an existing line):
```json
{ "product": "acme-wireless-headphones", "quantity": 2 }
```
- `PATCH /api/cart/items/{item_id}/` — set the absolute quantity:
```json
{ "quantity": 3 }
```
- `DELETE /api/cart/items/{item_id}/` — remove one line and release its reservation.
- `POST /api/cart/coupon/` — body `{ "code": "SAVE10" }`. Applies a valid coupon
  after automatic discounts and returns the full cart. Invalid, inactive, expired,
  wrong-currency or below-minimum coupons return `400 code`.
- `DELETE /api/cart/coupon/` — removes the applied coupon and returns the full cart.

All cart mutations return the full cart (`201` for add, `200` otherwise):

```json
{
  "id": 1,
  "items": [
    {
      "id": 4,
      "product": { "id": 3, "name": "Acme Wireless Headphones", "slug": "acme-wireless-headphones" },
      "quantity": 2,
      "unit_price": "2249.10",
      "line_subtotal": "4998.00",
      "discount_amount": "499.80",
      "line_total": "4498.20",
      "created_at": "2026-12-09T07:50:00Z",
      "updated_at": "2026-12-09T07:50:00Z"
    }
  ],
  "item_count": 2,
  "distinct_item_count": 1,
  "totals": [
    { "currency": "INR", "subtotal": "4998.00", "discount": "499.80", "total": "4498.20" }
  ],
  "coupon": null,
  "coupon_message": null
}
```

`items[].product` uses the product list summary (including `stock_status`,
`available_quantity` and promotion pricing). `unit_price` is the promotion-adjusted
unit price, `line_subtotal` is the base price times quantity, `discount_amount` is
the automatic promotion saving and `line_total` is the discounted line total.
`item_count` is the sum of quantities; `distinct_item_count` is the number of lines.
`totals` has one entry per currency with `subtotal`, `discount` (automatic plus
coupon) and `total`. Insufficient stock returns `400` with a `quantity` field and
does not change the cart.

When a coupon is attached, `coupon` contains `id`, `code`, `description`,
`discount_type`, `value`, `currency`, `min_order_amount`, `max_discount_amount`,
`discount_amount` and `applied`. `coupon_message` is `null` when the coupon is
applied, or a human-readable reason if a previously applied coupon no longer
qualifies (for example after the cart drops below its minimum or becomes
multi-currency). Coupons are cleared automatically when the cart becomes empty.

## Orders

Checkout turns the authenticated user's cart into an order inside one transaction.
It commits the cart's held inventory, snapshots product/seller/pricing data onto
order lines and clears the cart. Orders start `pending`.

Statuses: `pending`, `confirmed`, `processing`, `shipped`, `delivered`, `cancelled`.
Allowed transitions:

```
pending    → confirmed | cancelled
confirmed  → processing | cancelled
processing → shipped | cancelled
shipped    → delivered
delivered  → (terminal)
cancelled  → (terminal)
```

### Customer

- `POST /api/orders/checkout/` — create an order from the caller's non-empty,
  single-currency cart:
```json
{
  "shipping_name": "Ada Lovelace",
  "shipping_phone": "9876543210",
  "shipping_address1": "12 Analytical Engine Road",
  "shipping_address2": "Flat 4B",
  "shipping_city": "Bengaluru",
  "shipping_state": "Karnataka",
  "shipping_postal_code": "560001",
  "shipping_country": "India",
  "customer_note": "Leave at reception"
}
```
  Returns `201` with the order. Empty carts, inactive products, mismatched
  reservation/quantity and multi-currency carts return `400`.
- `GET /api/orders/` — the caller's orders, newest first. Filters: `status`,
  `q=<order number, name, email>`, `date_from=YYYY-MM-DD`, `date_to=YYYY-MM-DD`.
- `GET /api/orders/{number}/` — order detail.
- `POST /api/orders/{number}/cancel/` — body `{ "reason": "optional" }`. Allowed for
  pending/confirmed/processing orders; restocks committed units and records the
  cancelling user and reason.

An order includes `number`, `status`, `payment_status`, `currency`, `subtotal`, `discount_total`,
`coupon_code`, `coupon_discount`, `shipping_total`, `total`, the shipping fields,
`customer_note`, `customer` (`id`/`email`/names), `items`, `item_count`, `placed_at`,
`paid_at`, `updated_at`, `cancelled_at` and `cancellation_reason`. Each item contains snapshots:
`product`, `seller`, `product_name`, `product_slug`, `sku`, `seller_name`,
`image_url`, `currency`, `base_unit_price`, `unit_price`, `quantity`, `line_subtotal`,
`discount_amount`, `line_total` and `promotion_name`. `product`/`seller` may become
`null` if the catalog record is deleted; the snapshot fields remain.

### Admin

Requires an admin JWT. Same filters and serializer as the customer order endpoints.

- `GET /api/admin/orders/` — every order.
- `GET /api/admin/orders/{number}/` — order detail.
- `POST /api/admin/orders/{number}/status/` — body `{ "status": "<status>" }`.
  Enforces the transition table; cancellation restocks committed units.

### Seller

Requires an approved seller JWT. Sellers see orders that contain their own line
items, but the response is scoped: `items` contains only that seller's lines and
`item_count`/`seller_subtotal`/`seller_discount`/`seller_total` are seller-scoped.
`can_manage_status` is `false` for mixed-seller orders, and status changes on those
orders are blocked (`403`); otherwise sellers may apply valid transitions.

- `GET /api/seller/orders/` — orders containing the caller's items, newest first.
- `GET /api/seller/orders/{number}/` — seller-scoped order detail.
- `POST /api/seller/orders/{number}/status/` — body `{ "status": "<status>" }`.

## Promotions and coupons

Promotions and coupons are admin-managed. Product and cart pricing automatically
applies the best single active promotion to each product; promotions never stack.
Coupons are applied explicitly to a cart after automatic discounts.

### Promotions (admin)

- `GET /api/promotions/` — list promotions. Filters: `q=<text>`, `scope=<scope>`,
  `active=true|false`.
- `GET /api/promotions/{slug}/` — promotion detail.
- `POST /api/promotions/` — create. Body fields: `name` (required), optional `slug`,
  `description`, `discount_type=percentage|fixed`, `value`, `scope`,
  `product`/`category`/`brand`/`seller` id for the matching scope, `starts_at`,
  `ends_at`, `is_active`, `priority`.
- `PATCH`/`DELETE /api/promotions/{slug}/` — update or delete.

Scoped promotions must provide exactly one target matching `scope`; `all` requires
none. Percentages cannot exceed 100 and values must be positive. Pricing picks the
highest discount, breaking ties by priority and then id.

### Coupons (admin)

- `GET /api/coupons/` — list coupons. Filters: `q=<text>`, `active=true|false`.
- `POST /api/coupons/` — create. Body fields: `code` (required, stored uppercase),
  optional `description`, `discount_type=percentage|fixed`, `value`, `currency`,
  `min_order_amount`, `max_discount_amount`, `starts_at`, `ends_at`, `is_active`.
- `GET`/`PATCH`/`DELETE /api/coupons/{id}/` — detail, update or delete.

Coupons validate active state, validity window, cart currency, minimum order and
optional maximum discount. They do not stack with other coupons and are not
seller-scoped.

## Wishlist

Wishlist endpoints require authentication and are scoped to the caller. A product
can be saved once; adding an already-saved product is idempotent.

- `GET /api/wishlist/` — saved products, newest first:
```json
[
  {
    "id": 2,
    "product": { "id": 3, "name": "Acme Wireless Headphones", "slug": "acme-wireless-headphones" },
    "created_at": "2026-12-09T07:50:00Z"
  }
]
```
- `POST /api/wishlist/` — body `{ "product": "<product slug>" }`. Returns `201` when
  newly saved, `200` when it already existed. Inactive products return `400`.
- `DELETE /api/wishlist/{product_slug}/` — remove one saved product. `204`.

## Payments

Payments use a provider abstraction. Local development runs `sandbox`, which
mirrors the create-intent + signed-webhook flow of a live gateway without moving
money. The order price is always read on the server; clients cannot send an amount.

Payment attempt statuses: `created`, `paid`, `failed`, `cancelled`, `refunded`.
Order payment statuses: `unpaid`, `pending`, `paid`, `failed`, `refunded`.
Online payment is allowed only for `pending`/`confirmed` orders. A successful
payment moves a `pending` order to `confirmed` and sets `paid_at`.

### Customer

- `POST /api/payments/orders/{order_number}/` - create (or reuse an open) payment
  attempt for the caller's payable order. Returns `201` with the attempt.
- `GET /api/payments/orders/{order_number}/` - the caller's attempts for an order,
  newest first.
- `GET /api/payments/{reference}/` - payment detail; owners and admins only.
- `POST /api/payments/{reference}/sandbox/` - sandbox-only completion:
```json
{ "outcome": "success" }
```
  Use `failure` to simulate a declined payment. The server builds and signs the
  same webhook event a provider would send, then processes it through the normal
  idempotent path. Disabled when `PAYMENT_SANDBOX_ENABLED` is off.

A payment includes `reference`, `order_number`, `provider`, `provider_order_id`,
`provider_payment_id`, `amount`, `currency`, `status`, `method`, `failure_code`,
`failure_message`, `checkout`, `created_at`, `updated_at`, `paid_at`, `failed_at`
and `cancelled_at`. `checkout` is provider-specific; the sandbox uses
`{ "mode": "sandbox", "reference": "...", "provider": "sandbox" }`.

### Webhooks

- `POST /api/payments/webhooks/{provider}/` - provider callback. The raw request
  body must be signed with HMAC-SHA256 using `PAYMENT_WEBHOOK_SECRET`; the signature
  is read from `PAYMENT_WEBHOOK_HEADER` (default `X-Payment-Signature`).
  Invalid signatures return `401`. The event ID is unique per provider, so
  replays return `{ "status": "ignored" }` and do not change state. Amount or
  currency mismatches are recorded as ignored events.

### Admin

Requires an admin JWT.

- `GET /api/admin/payments/` - all attempts. Filters: `status`, `provider`,
  `q=<reference, order number, email, payment id>`, `ordering`.
- `GET /api/admin/payments/{reference}/` - attempt detail with customer and order
  status.

## Conventions

- JSON request/response bodies.
- Validation errors use DRF's standard `400` field-error format.
- Access is controlled server-side; frontend route guards are convenience only.

## Returns and refunds

Returns are requested by the customer for a delivered, paid order. Admins/sellers (for manageable orders) review and can move the return through 
equested -> approved -> received -> refunded (or reject/cancel). Refunding marks the paid payment as refunded and the order/payment status as refunded.

- GET /api/returns/ - list the current customer's return requests.
- POST /api/returns/ - create a return request. Body: { "order_number": "SS-...", "reason": "...", "details": "..." }.
- GET /api/returns/{id}/ - return detail (owner).
- POST /api/returns/{id}/cancel/ - cancel an open request (owner).

### Admin / seller
- GET /api/admin/returns/ - list/filter all return requests (status, q).
- GET /api/admin/returns/{id}/ - detail.
- POST /api/admin/returns/{id}/status/ - body { "status": "approved|rejected|received|refunded|cancelled", "admin_note": "..." }.
- GET /api/seller/returns/ and POST /api/seller/returns/{id}/status/ - same shape, limited to manageable (non-mixed) seller orders.

## Reviews and ratings

Reviews are real customer feedback (no fabricated counts). One review per user per product. is_verified_purchase is set when the user has a delivered order containing the product.

- GET /api/products/{slug}/reviews/ - public. Returns { "summary": { "rating_average", "rating_count" }, "results": [...] } (approved reviews).
- POST /api/products/{slug}/reviews/ - auth required. Body: { "rating": 1-5, "title": "...", "comment": "..." }.
- PATCH /api/reviews/{id}/ - owner/admin. Update rating/title/comment (is_approved admin-only).
- DELETE /api/reviews/{id}/ - owner/admin.
- GET /api/my/reviews/ - current user's reviews.

Product list/detail responses now include 
ating_average and 
ating_count (approved reviews only).

## Marketplace commissions and settlements

Commission is calculated from immutable order line totals at payment time. Rate
precedence: product `commission_rate` > category `commission_rate` > seller
`SellerProfile.commission_rate` (default 10%). Rates are admin-managed (seller
writes are ignored); product override is admin-only. Customer shipping is not
commissionable in this phase. Refunding an order marks pending commission records
refunded; settled records are not changed.

- GET /api/seller/commissions/ - seller's commission records (list/detail).
- GET /api/seller/commissions/summary/ - pending/settled/refunded counts and earnings.
- GET /api/seller/settlements/ - seller's settlements.
- GET /api/admin/commissions/ - all commission records.
- GET /api/admin/settlements/ - all settlements.
- POST /api/admin/settlements/ - body { \"seller_id\": 2 }: creates a pending settlement from all pending, unsettled records for that seller (single currency only).
- POST /api/admin/settlements/{id}/pay/ - optional { \"note\": \"Paid by bank transfer\" }: marks settlement paid and its records settled.


## Advanced search (Phase 16)

- `q` searches product name, SKU, short/long description, brand name and category name. Results are ranked by relevance by default when `q` is present (exact/prefix name matches first), then featured/newest; explicit `ordering=relevance` is also accepted.
- `GET /api/products/suggestions/?q=<term>&limit=<1..10>` - public autocomplete: returns `{ query, products, categories, brands }`. Terms shorter than 2 characters return empty lists.

## Reporting and analytics (Phase 17)

Analytics endpoints are role-scoped and accept `?days=<1..365>` (default `30`).
Responses include `range`, `summary`, a zero-filled daily `sales` series, `top_products`,
and `order_statuses`/`payment_statuses`. All money values are currency-coded strings.

- `GET /api/admin/analytics/` - admin only; adds `top_sellers`, marketplace revenue/commission, settlement, customer, product, seller, stock, return and review metrics.
- `GET /api/admin/analytics/export/?days=30&format=csv` - admin only; downloads the same report as CSV, XLSX, or PDF (`format=csv|xlsx|pdf`).
- `GET /api/seller/analytics/` - seller only; scoped to the authenticated seller's order items, products, inventory, reviews and commissions.
- `GET /api/seller/analytics/export/?days=30&format=csv` - seller only; downloads the seller-scoped report as CSV, XLSX, or PDF.

## Notifications (Phase 15)

In-app notifications are created by signals for order placement/status changes,
payment status updates, return requests/status changes, and product reviews. Email
notifications are delivered asynchronously through Celery (`celery-worker` service;
Redis broker; console email backend by default).

- GET /api/notifications/ - authenticated user's notifications with `unread_count` and `results`.
- GET /api/notifications/unread-count/ - `{ "unread_count": N }`.
- POST /api/notifications/read-all/ - marks all notifications read.
- POST /api/notifications/{id}/read/ - marks one notification read (owner only).
