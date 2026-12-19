# Document 0.2 - Current Architecture Diagrams (Phase 0)

**Status:** Draft (Phase 0)  
**Date:** 2026-12-19  
**Evidence basis:** `docker-compose.yml`, `docker-compose.prod.yml`, `deploy/nginx.conf`, `backend/config/*`, app models/services/views, frontend route trees. Diagrams reflect verified code structure.

## 1. High-Level Architecture (Current)

```mermaid
flowchart TB
    subgraph Clients
        C[Customer Browser]
        S[Seller Browser]
        A[Admin Browser]
    end

    subgraph Frontends
        SF[Storefront\nNext.js 15 / React 19\n:3000]
        SP[Seller Portal\nVite + React 19\n:5173]
        AP[Admin Portal\nVite + React 19\n:5174]
    end

    C --> SF
    S --> SP
    A --> AP

    SF -->|REST/JSON JWT\nNEXT_PUBLIC_API_BASE_URL| API
    SP -->|REST/JSON JWT\nVITE_API_BASE_URL| API
    AP -->|REST/JSON JWT\nVITE_API_BASE_URL| API

    subgraph Backend[Modular Monolith]
        API[Django + DRF\n:8000]
        CW[Celery Worker]
    end

    API --> PG[(PostgreSQL 16)]
    API --> RD[(Redis 7\ncache + broker/result)]
    CW --> RD
    CW --> PG
    CW --> SMTP[SMTP / Console Email]
    API -->|signed webhook verify| PAY[Sandbox Payment Provider\n(internal adapter)]
```

## 2. Backend Module Diagram (Current)

```mermaid
flowchart LR
    subgraph Django[config/ + apps/]
        Common[common\nhealth/pagination/roles]
        Accounts[accounts\nauth/profile/JWT]
        Catalog[catalog\nproducts/images]
        Tax[categories + brands]
        Sellers[sellers\nprofiles/approval]
        Inv[inventory\nstock/reservations/ledger]
        Cart[cart]
        Wish[wishlist]
        Promo[promotions\npricing/coupons]
        Orders[orders\ncheckout/status]
        Pay[payments\nprovider/webhooks]
        Ship[shipping\nmethods/shipments]
        Returns[returns]
        Reviews[reviews]
        Comm[commissions\nrecords/settlements]
        Notif[notifications\nsignals+email task]
        Analytics[analytics\nreports/exports]
    end

    Catalog --> Tax
    Catalog --> Sellers
    Catalog --> Inv
    Cart --> Catalog
    Cart --> Inv
    Cart --> Promo
    Cart --> Ship
    Wish --> Catalog
    Orders --> Cart
    Orders --> Inv
    Orders --> Ship
    Orders --> Promo
    Pay --> Orders
    Pay --> Comm
    Ship --> Orders
    Returns --> Orders
    Reviews --> Catalog
    Reviews --> Orders
    Comm --> Orders
    Comm --> Sellers
    Notif --> Orders
    Notif --> Pay
    Notif --> Returns
    Notif --> Reviews
    Notif --> Catalog
    Analytics --> Orders
    Analytics --> Catalog
    Analytics --> Inv
    Analytics --> Comm
    Analytics --> Reviews
    Analytics --> Returns
    Common --> Accounts
```

**Note:** Dependencies are inferred from imports/relationships. The monolith shares one DB and process; module boundaries are logical, not deploy-time boundaries.

## 3. Database Relationship Diagram (Key Entities)

```mermaid
erDiagram
    USER ||--o| PROFILE : has
    USER ||--o| SELLER_PROFILE : has
    USER ||--o| CART : owns
    USER ||--o{ PRODUCT : sells
    USER ||--o{ ORDER : places
    USER ||--o{ WISHLIST_ITEM : saves
    USER ||--o{ REVIEW : writes
    USER ||--o{ NOTIFICATION : receives

    CATEGORY ||--o{ CATEGORY : parent_of
    CATEGORY ||--o{ PRODUCT : categorizes
    BRAND ||--o{ PRODUCT : brands
    SELLER_PROFILE }o--|| USER : belongs_to

    PRODUCT ||--o{ PRODUCT_IMAGE : has
    PRODUCT ||--o| INVENTORY : stocked_as
    PRODUCT ||--o{ STOCK_MOVEMENT : logs
    PRODUCT ||--o{ CART_ITEM : in_cart
    PRODUCT ||--o{ WISHLIST_ITEM : wished
    PRODUCT ||--o{ ORDER_ITEM : ordered_as
    PRODUCT ||--o{ REVIEW : reviewed

    CART ||--o{ CART_ITEM : contains
    CART }o--o| COUPON : applies
    CART }o--o| SHIPPING_METHOD : selects

    PROMOTION }o--o| PRODUCT : targets
    PROMOTION }o--o| CATEGORY : targets
    PROMOTION }o--o| BRAND : targets
    PROMOTION }o--o| USER : targets_seller

    ORDER ||--o{ ORDER_ITEM : contains
    ORDER ||--o{ PAYMENT : has_attempts
    ORDER ||--o| SHIPMENT : ships_as
    ORDER ||--o{ RETURN_REQUEST : may_have
    ORDER ||--o{ COMMISSION_RECORD : generates

    ORDER_ITEM }o--o| PRODUCT : snapshot_of
    ORDER_ITEM }o--o| USER : seller_snapshot
    ORDER_ITEM ||--o| REVIEW : may_have
    ORDER_ITEM ||--o| COMMISSION_RECORD : earns

    PAYMENT ||--o{ PAYMENT_EVENT : receives
    SHIPMENT ||--o{ SHIPMENT_EVENT : tracks
    COMMISSION_RECORD }o--o| SETTLEMENT : settled_in
    SETTLEMENT }o--|| USER : pays_seller
```

## 4. Authentication Flow (JWT)

```mermaid
sequenceDiagram
    autonumber
    participant U as User (Storefront/Seller/Admin)
    participant FE as Frontend App
    participant API as Django /api/auth/*
    participant DB as PostgreSQL

    U->>FE: Submit email + password
    FE->>API: POST /api/auth/login/
    API->>DB: Authenticate user (email)
    DB-->>API: User (role, is_email_verified)
    API-->>FE: access + refresh JWT + user payload
    FE->>FE: Store tokens (token store)

    U->>FE: Open protected page/action
    FE->>API: Request with Authorization: Bearer access
    API->>API: JWT auth + role/permission check
    API-->>FE: 200 data / 401 / 403

    FE->>API: POST /api/auth/token/refresh/ (on 401)
    API-->>FE: New access (+ rotated refresh)
    FE->>API: Retry original request

    U->>FE: Logout
    FE->>API: POST /api/auth/logout/ (refresh)
    API->>DB: Blacklist refresh token
    API-->>FE: 205
```

## 5. Order Lifecycle Flow

```mermaid
stateDiagram-v2
    [*] --> Pending: Checkout creates order
    Pending --> Confirmed: Admin/seller status update\nor payment webhook marks paid
    Pending --> Cancelled: Customer/admin cancels
    Confirmed --> Processing: Admin/seller
    Confirmed --> Cancelled: Admin/seller/customer (per rules)
    Processing --> Shipped: Admin/seller (+ shipment update)
    Processing --> Cancelled: Admin/seller (per rules)
    Shipped --> Delivered: Admin/seller (+ shipment delivered)
    Delivered --> [*]
    Cancelled --> [*]

    note right of Pending
      Checkout: validates cart, reserves/commits stock,
      snapshots prices/shipping, clears cart.
    end note
    note right of Cancelled
      Cancellation restocks committed units,
      cancels open CREATED payments.
    end note
```

## 6. Payment Flow (Sandbox / Webhook)

```mermaid
sequenceDiagram
    autonumber
    participant C as Customer
    participant FE as Storefront
    participant API as Payments API
    participant Prov as SandboxProvider
    participant DB as PostgreSQL

    C->>FE: Pay order
    FE->>API: POST /api/payments/orders/{order_number}/
    API->>DB: Lock order, validate payable status/amount
    API->>Prov: create_intent(payment)
    Prov-->>API: provider_order_id + checkout payload
    API->>DB: Create/reuse Payment (CREATED), set order payment pending
    API-->>FE: Payment payload

    C->>FE: Simulate success/failure (sandbox)
    FE->>API: POST /api/payments/{reference}/sandbox/
    API->>Prov: build signed event
    API->>API: process_webhook(signature verified)
    API->>DB: Unique PaymentEvent (idempotent)
    API->>DB: Lock payment+order; update status
    alt paid
        API->>DB: Payment=PAID, Order=PAID/Confirmed, paid_at
        API->>DB: ensure_commissions_for_paid_order()
    else failed
        API->>DB: Payment=FAILED, Order payment FAILED
    end
    API-->>FE: Payment result
```

## 7. Inventory Reservation Flow

```mermaid
sequenceDiagram
    autonumber
    participant U as Customer
    participant Cart as Cart Service
    participant Inv as Inventory Service
    participant DB as PostgreSQL
    participant Ord as Order Checkout

    U->>Cart: Add/update cart item
    Cart->>DB: select_for_update cart/item
    Cart->>Inv: reserve_stock(delta) (if tracked)
    Inv->>DB: select_for_update inventory
    Inv->>DB: update reserved_quantity + StockMovement(RESERVATION)
    Cart->>DB: save CartItem(quantity,reserved_quantity)

    U->>Cart: Remove/decrease/clear
    Cart->>Inv: release_stock(held delta)
    Inv->>DB: movement RELEASE, reserved decreases

    U->>Ord: Checkout
    Ord->>DB: lock cart + items
    Ord->>Ord: validate active products, reservations, currency, totals
    Ord->>Inv: commit_sale(reserved qty)
    Inv->>DB: quantity-=sold, reserved-=sold, movement SALE
    Ord->>DB: create Order + OrderItems snapshots
    Ord->>DB: clear cart items/coupon/shipping

    U->>Ord: Cancel eligible order
    Ord->>Inv: return_stock(committed qty)
    Inv->>DB: quantity+=returned, movement RETURN
```

## 8. Frontend-to-Backend Communication Flow

```mermaid
flowchart LR
    subgraph Storefront[Storefront Next.js]
        SSR[Server components/routes]
        CSR[Client components]
        SA[Storefront API client\nsrc/lib/api.ts]
    end
    subgraph Seller[Seller Portal Vite]
        SR[React routes/pages]
        SApi[API client + token store]
    end
    subgraph Admin[Admin Portal Vite]
        AR[React routes/pages]
        AApi[API client + token store]
    end

    SSR -->|API_INTERNAL_URL (server-side)| BE
    CSR --> SA -->|NEXT_PUBLIC_API_BASE_URL| BE
    SR --> SApi -->|VITE_API_BASE_URL + Bearer JWT| BE
    AR --> AApi -->|VITE_API_BASE_URL + Bearer JWT| BE

    BE[Django DRF /api/*] --> DB[(PostgreSQL)]
    BE --> Redis[(Redis)]
```

## Notes / Gaps Visible in Diagrams
- No API gateway/BFF; frontends call monolith directly.
- No event bus/outbox; domain side effects are synchronous/in-process signals + Celery email task.
- No separate read model/search service; search is DB `icontains` query.
- No ML platform component exists (by design requirement for future: must be independent).
