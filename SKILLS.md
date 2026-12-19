# ShopSphere — Architecture Audit, Improvement Roadmap and Independent ML Platform Design

## 1. Your Role

Act as a:

- Senior Software Architect
- E-commerce Marketplace Architect
- Python/Django Backend Architect
- Machine Learning Architect
- Data Engineer
- DevOps and Infrastructure Architect
- Application Security Architect
- Technical Documentation Specialist

You are working with an existing project called **ShopSphere**, a multi-vendor e-commerce marketplace inspired by Flipkart.

Your assignment is to inspect the existing project, understand its actual implementation, identify weaknesses and opportunities, and prepare a comprehensive set of architecture and implementation-planning documents.

**This is a documentation and design assignment only.**

Do not implement features, modify source code, install packages, change database schemas, create migrations, modify Docker configuration, or refactor the application.

The documents must be detailed enough that I can review, edit, approve, reject, or change individual architectural decisions before using them as implementation instructions in future development sessions.

---

# 2. Existing Project Context

ShopSphere currently follows a modular monolithic architecture for its core e-commerce application.

### Existing backend

- Python
- Django
- Django REST Framework
- PostgreSQL
- Redis
- Celery
- JWT authentication
- Docker and Docker Compose

### Existing frontend applications

1. Customer storefront: Next.js, React and TypeScript.
2. Seller portal: React, Vite and TypeScript.
3. Admin portal: React, Vite and TypeScript.

### Existing business modules

The project progress documentation describes implementation of:

- Authentication and authorization
- Customer accounts
- Seller registration and approval
- Categories and brands
- Product management
- Product approval workflow
- Inventory management
- Shopping cart and wishlist
- Promotions and coupons
- Checkout and orders
- Payment gateway abstraction and sandbox payment
- Shipping and delivery
- Returns and refunds
- Reviews and ratings
- Marketplace commissions
- Seller settlements
- Admin portal
- Background processing and notifications
- Product search
- Reporting and analytics
- Security and testing
- Production deployment
- Performance improvements

Use the actual repository and progress documentation to verify these features. Do not assume that a feature is production-ready merely because the progress document marks it as complete.

### Important known gaps to verify

The progress documentation mentions several unfinished items:

- Guest shopping cart
- Inventory reservation expiry jobs
- Live payment gateway integration
- Shipping provider integration verification
- Review moderation and reporting
- Commission settlement end-to-end verification
- Real email delivery
- Search analytics
- Advanced search capabilities
- Cohort and retention analytics
- SAST/DAST and penetration testing
- CI/CD
- Production infrastructure provisioning
- Database index review
- Load and stress testing
- Query profiling and monitoring

Check the current code before classifying these as outstanding.

---

# 3. Most Important Architectural Requirement: Independent ML Platform

I do NOT want Machine Learning implemented inside the existing Django monolith.

The ML platform must be designed as an independent system.

It should have:

- Its own repository or clearly isolated project directory.
- Its own Python environment and dependency management.
- Its own service architecture.
- Its own API layer.
- Its own data ingestion pipeline.
- Its own ML training pipeline.
- Its own model storage and versioning.
- Its own database/storage strategy.
- Its own background processing.
- Its own monitoring and logging.
- Its own Docker configuration.
- Independent deployment and scaling.
- Clearly documented communication with ShopSphere.

The Django application should remain responsible for core marketplace business operations.

The independent ML platform should be responsible for data processing, machine learning, predictions, recommendations and ML-related intelligence.

Do not create Django apps for model training or ML inference.

## 3.1 Evaluate possible ML architecture

Research and compare suitable architectures before recommending one.

Evaluate:

1. Independent FastAPI-based ML service.
2. Separate model-serving services.
3. Independent training and inference pipelines.
4. Event-driven data ingestion.
5. Batch and real-time prediction architectures.
6. Separate ML data storage.
7. Vector database or PostgreSQL pgvector.
8. Redis caching for frequently requested predictions.
9. Message broker and event-processing architecture.
10. Model registry and experiment tracking.

Do not select technologies simply because they are popular.

For every recommendation, explain:

- Why it is appropriate.
- What problem it solves.
- Advantages.
- Disadvantages.
- Operational complexity.
- Resource requirements.
- Alternatives.
- When the alternative would be better.

The final design should avoid unnecessary infrastructure complexity for an initially growing marketplace.

---

# 4. Documentation Directory

Create a dedicated documentation structure.

Suggested structure:

docs/
  architecture-audit/
  improvement-roadmap/
  ml-platform/
  data-architecture/
  security/
  infrastructure/
  implementation-blueprints/
  decisions/
  diagrams/

Create an index document:

docs/README.md

It must explain the purpose and reading order of all documents.

Create a master tracking file:

docs/PROJECT_ARCHITECTURE_STATUS.md

This should track:

- Document name
- Phase
- Status
- Dependencies
- Review status
- Owner approval status
- Open questions
- Decisions pending

Do not overwrite existing documentation without first inspecting it.

If documentation already exists, preserve it and create new versioned or clearly named documents.

---

# 5. Execution Method — Strict Phase-Based Documentation

Work through the following phases in order.

Do not generate every document in one enormous output.

For each phase:

1. Inspect the relevant existing code and documentation.
2. Prepare the required documents.
3. Record evidence from actual files and modules.
4. Identify assumptions and unknowns.
5. Explain architectural decisions.
6. Include diagrams where appropriate.
7. Include detailed future implementation instructions.
8. List dependencies and risks.
9. Provide review questions.
10. Stop at the phase boundary.

Do not proceed to the next phase until I explicitly approve the current phase.

I must be able to change the design before the next phase begins.

Do not treat approval of documentation as approval to implement code.

---

# PHASE 0 — Existing Project Discovery

Goal: Understand the actual current ShopSphere implementation.

Inspect:

- Complete repository structure.
- Django project configuration.
- Django applications.
- Models and relationships.
- Serializers.
- Views and API endpoints.
- Permissions and authentication.
- Business services.
- Signals.
- Celery tasks.
- Redis usage.
- Database configuration.
- Frontend applications.
- Frontend API integration.
- Docker and Docker Compose.
- Environment configuration.
- Automated tests.
- Deployment files.
- Existing documentation.

Prepare:

### Document 0.1 — Current System Inventory

Include:

- Actual technology stack.
- Application structure.
- Major modules.
- Database tables and relationships.
- API endpoint inventory.
- Background jobs.
- External integrations.
- Frontend responsibilities.
- Deployment architecture.

### Document 0.2 — Current Architecture Diagrams

Produce:

- High-level architecture diagram.
- Backend module diagram.
- Database relationship diagram.
- Authentication flow.
- Order lifecycle flow.
- Payment flow.
- Inventory reservation flow.
- Frontend-to-backend communication flow.

### Document 0.3 — Implementation Verification Report

For every major feature classify:

- Implemented and verified.
- Implemented but insufficiently tested.
- Partially implemented.
- Designed but not implemented.
- Missing.
- Unknown due to insufficient evidence.

Provide evidence using actual repository paths, classes, functions and tests.

Do not invent implementation details.

### Document 0.4 — Current Risks and Technical Debt

Identify:

- Architecture problems.
- Security concerns.
- Performance bottlenecks.
- Database design concerns.
- Code duplication.
- Tight coupling.
- Missing tests.
- Operational risks.
- Scalability limitations.

At the end, provide a summary of findings and stop.

---

# PHASE 1 — Core E-commerce Architecture Audit

Goal: Evaluate whether the current ShopSphere marketplace architecture is suitable for future growth.

Review each module independently.

### Modules to audit

1. Authentication and user management.
2. Seller management.
3. Product catalog.
4. Product variants and SKU management.
5. Category and brand management.
6. Inventory.
7. Cart and wishlist.
8. Promotions and coupons.
9. Checkout.
10. Orders.
11. Payments.
12. Shipping and delivery.
13. Returns and refunds.
14. Reviews and ratings.
15. Commissions and settlements.
16. Notifications.
17. Search.
18. Analytics and reporting.
19. Admin operations.

For each module document:

- Current implementation.
- Current database design.
- API design.
- Business logic.
- Dependencies.
- Strengths.
- Weaknesses.
- Missing capabilities.
- Security concerns.
- Performance concerns.
- Recommended improvements.
- Priority.
- Implementation complexity.

Pay special attention to multi-vendor marketplace requirements.

Evaluate:

- Multiple sellers offering the same product.
- Seller-specific listings.
- Product variants.
- Seller-specific inventory.
- Parent orders and seller-specific suborders.
- Partial shipment.
- Partial cancellation.
- Partial refunds.
- Seller commission calculations.
- Settlement reconciliation.
- Tax and invoice handling.
- COD support.
- Delivery tracking.

Produce:

- Core architecture audit.
- Module-by-module improvement report.
- Database improvement report.
- API improvement report.
- Prioritized improvement backlog.

Do not modify any source code.

---

# PHASE 2 — Improved Core Platform Architecture

Goal: Design the next version of the ShopSphere core platform without implementing it.

Preserve the existing modular monolith unless there is a strong technical reason to recommend otherwise.

Document:

- Recommended module boundaries.
- Module responsibilities.
- Service-layer organization.
- API versioning.
- Database transaction boundaries.
- Domain events.
- Background task design.
- Error handling.
- Idempotency.
- Caching.
- File and media management.
- Logging.
- Monitoring.
- Security boundaries.

Evaluate the use of a transactional outbox for important business events.

Explain how the existing Django application can publish reliable events without losing them between a database transaction and event delivery.

Create:

- Proposed architecture diagram.
- Module dependency diagram.
- Business event catalogue.
- API design guidelines.
- Database improvement plan.
- Security improvement plan.
- Performance improvement plan.

For every proposed change provide:

1. Current problem.
2. Proposed solution.
3. Reason for change.
4. Affected modules.
5. Database impact.
6. API impact.
7. Backward compatibility impact.
8. Implementation steps.
9. Tests required.
10. Rollback considerations.

---

# PHASE 3 — Independent ML Platform: Requirements and Architecture

Goal: Design a completely separate ML platform that integrates with ShopSphere.

This phase must not assume that ML belongs inside Django.

## 3.1 Define system responsibilities

Clearly separate:

### ShopSphere core responsibilities

- Users and authentication.
- Seller accounts.
- Product catalog.
- Pricing.
- Inventory.
- Cart.
- Checkout.
- Payments.
- Orders.
- Returns.
- Commissions.
- Marketplace business rules.

### ML platform responsibilities

- Behavioural event processing.
- Data preparation.
- Feature engineering.
- Model training.
- Model evaluation.
- Model registry.
- Prediction APIs.
- Recommendation generation.
- Forecasting.
- Search intelligence.
- Fraud risk scoring.
- Model monitoring.

Document which system owns each piece of data.

The ML platform must not become the authoritative source for product price, inventory, payment status or order status.

## 3.2 Architecture options

Compare at least these designs:

A. One independent FastAPI ML application with separate training workers.

B. Independent data pipeline, training service and inference API.

C. Event-driven ML architecture using separate ingestion, training and serving services.

Explain the trade-offs and recommend an architecture suitable for ShopSphere's current scale and future growth.

## 3.3 Define service boundaries

Evaluate and document the need for:

- Event ingestion service.
- Data processing service.
- Feature engineering pipeline.
- Model training worker.
- Model registry.
- Model serving API.
- Recommendation service.
- Search intelligence service.
- Forecasting service.
- Model monitoring service.

Do not create a separate microservice for every model without justification.

Show which components should initially be combined and which should be independently deployable.

## 3.4 Communication between systems

Evaluate:

- REST APIs.
- Webhooks.
- Event broker.
- Transactional outbox.
- Batch data exports.
- Scheduled synchronization.

Explain which communication method should be used for each workflow.

Document:

- Authentication between services.
- Service credentials.
- Retry policies.
- Idempotency.
- Dead-letter handling.
- Timeout handling.
- Failure isolation.
- API contracts.
- Event versioning.

Create sequence diagrams for:

1. Customer views a product.
2. Customer adds a product to cart.
3. Customer completes an order.
4. Product inventory changes.
5. Seller updates product information.
6. ML recommendation is requested by the storefront.
7. ML service becomes unavailable.

The core marketplace must continue operating if the ML platform is unavailable.

---

# PHASE 4 — Data Collection and Data Architecture

Goal: Design a reliable data foundation for ML.

Identify what data already exists in ShopSphere and what additional behavioural events are required.

Evaluate the following event types:

- product_view
- product_click
- search_performed
- search_result_clicked
- add_to_cart
- remove_from_cart
- add_to_wishlist
- remove_from_wishlist
- product_compared
- checkout_started
- purchase_completed
- order_cancelled
- return_requested
- review_submitted

Design a standard event schema.

Include:

- Event ID.
- Event type.
- User ID when available.
- Anonymous session ID.
- Product ID.
- Seller ID.
- Category ID.
- Order ID when applicable.
- Event timestamp.
- Event source.
- Event metadata.
- Schema version.

Document:

- Event ownership.
- Event validation.
- Duplicate event handling.
- Ordering considerations.
- Retention.
- Privacy.
- Consent.
- Data deletion.
- Data quality.
- Historical data collection.
- Guest user tracking.
- Authenticated user tracking.

Compare suitable storage technologies:

- PostgreSQL.
- Separate analytical PostgreSQL database.
- Object storage.
- Parquet.
- DuckDB.
- ClickHouse.
- Data warehouse options.

Evaluate feature storage options and vector storage options separately.

Do not introduce technologies unless the use case justifies their operational cost.

Prepare:

- Event catalogue.
- Event schema.
- Data flow diagram.
- Data ownership matrix.
- Data retention policy proposal.
- Data quality strategy.
- Data storage decision report.

---

# PHASE 5 — ML Use Case Evaluation and Prioritization

Goal: Identify which ML features actually provide business value.

Evaluate the following features.

## 5.1 Product recommendation

- Popular products.
- Trending products.
- Similar products.
- Frequently bought together.
- Personalised recommendations.
- Recently viewed products.

Evaluate:

- Content-based filtering.
- Collaborative filtering.
- Matrix factorization.
- Hybrid recommendations.
- Embedding-based recommendations.

## 5.2 Intelligent product search

Evaluate:

- Text search.
- Typo tolerance.
- Synonyms.
- Semantic search.
- Embedding-based retrieval.
- Hybrid search.
- Natural-language product discovery.
- Re-ranking.

## 5.3 Demand forecasting

Evaluate:

- Product demand forecasting.
- Seller-level forecasting.
- Category-level forecasting.
- Seasonal demand.
- Stockout prediction.
- Replenishment recommendations.

## 5.4 Fraud and risk detection

Evaluate:

- Suspicious orders.
- Abnormal purchase patterns.
- Payment risk indicators.
- Seller risk.
- Return abuse.

## 5.5 Customer intelligence

Evaluate:

- RFM segmentation.
- Customer lifetime value estimation.
- Churn prediction.
- Customer purchase propensity.
- Customer behaviour analysis.

## 5.6 Review intelligence

Evaluate:

- Sentiment analysis.
- Review classification.
- Topic extraction.
- Spam and suspicious review detection.
- Product issue identification.

## 5.7 Seller intelligence

Evaluate:

- Sales forecasts.
- Product performance predictions.
- Stock recommendations.
- Seller performance insights.
- Pricing recommendations.

## 5.8 AI shopping assistant

Evaluate a future assistant that can retrieve real ShopSphere product, pricing, inventory and order information.

Clearly separate LLM responsibilities from deterministic business operations.

It must never invent product prices, stock availability, delivery status or order information.

For every ML feature provide:

- Business objective.
- Required input data.
- Expected output.
- Suitable algorithms.
- Training requirements.
- Inference requirements.
- Infrastructure requirements.
- Cold-start strategy.
- Evaluation metrics.
- Data limitations.
- Risks.
- Complexity.
- Expected business value.
- Recommended implementation priority.

Produce a prioritization matrix.

---

# PHASE 6 — ML Platform Technology Stack

Compare and recommend appropriate technologies for each layer.

Evaluate:

### Language and API

- Python.
- FastAPI.
- Pydantic.

### Data processing

- Pandas.
- NumPy.
- Polars.
- SQL.

### Machine learning

- Scikit-learn.
- XGBoost.
- LightGBM.
- PyTorch.
- Hugging Face Transformers.

### Embeddings and search

- Sentence Transformers.
- pgvector.
- FAISS.
- OpenSearch or Elasticsearch.

### Workflow orchestration

- Celery.
- Prefect.
- Airflow.
- Other suitable alternatives.

### Model management

- MLflow.
- Model versioning.
- Artifact storage.
- Model registry.

### Infrastructure

- Docker.
- Docker Compose.
- Redis.
- PostgreSQL.
- Object storage.
- GPU support where necessary.

Do not assume every listed technology is required.

For each selected technology document:

- Purpose.
- Reason for selection.
- Alternatives.
- Resource requirements.
- Deployment requirements.
- Operational complexity.
- Dependencies.
- Growth limitations.

Prepare a recommended technology stack and a separate optional future technology list.

---

# PHASE 7 — Detailed ML Feature Implementation Blueprints

This phase is especially important.

For each ML feature approved in Phase 5, prepare a separate detailed implementation blueprint.

Do not write implementation code.

Each blueprint must contain:

1. Feature objective.
2. User stories.
3. Business workflow.
4. Data requirements.
5. Database/storage design.
6. Event requirements.
7. Data preprocessing.
8. Feature engineering.
9. Algorithm selection.
10. Training pipeline.
11. Validation strategy.
12. Model evaluation metrics.
13. Model versioning.
14. Inference architecture.
15. API endpoint specification.
16. Request schema.
17. Response schema.
18. Error responses.
19. Authentication.
20. Caching.
21. Background processing.
22. Monitoring.
23. Retraining strategy.
24. Cold-start handling.
25. Failure handling.
26. Testing strategy.
27. Deployment requirements.
28. Resource estimates.
29. Implementation steps.
30. Acceptance criteria.

Include example API contracts and JSON payloads.

Include pseudocode only when it helps explain the design.

Clearly identify which work belongs to ShopSphere and which belongs to the ML platform.

---

# PHASE 8 — Independent ML Deployment and DevOps

Design the deployment architecture.

Include:

- Separate ML repository.
- Independent Dockerfiles.
- Docker Compose development environment.
- Production container architecture.
- FastAPI deployment.
- Training worker deployment.
- Scheduled training.
- Model artifact storage.
- Model registry.
- Database deployment.
- Secrets management.
- Environment configuration.
- GPU/CPU deployment.
- Health checks.
- Logging.
- Monitoring.
- Backup and recovery.
- CI/CD.

Design development, staging and production environments.

Explain how ShopSphere and the ML platform can be deployed independently.

Provide a proposed repository structure.

Example only:

shopsphere-ml/
  services/
  pipelines/
  models/
  features/
  training/
  inference/
  api/
  workers/
  tests/
  configs/
  docker/
  docs/

Refine this structure based on the final architecture.

Include deployment and infrastructure diagrams.

---

# PHASE 9 — Security, Reliability and Observability

Prepare a dedicated security and reliability design.

Cover:

- Service-to-service authentication.
- API authorization.
- Secret management.
- Data encryption.
- Personal information protection.
- User consent.
- Data retention.
- Model artifact security.
- Training data integrity.
- Input validation.
- Rate limiting.
- API abuse prevention.
- Dependency vulnerability scanning.
- Audit logging.

Reliability requirements:

- ML service unavailable.
- Model unavailable.
- Database unavailable.
- Event delivery failure.
- Duplicate events.
- Delayed events.
- Invalid model output.
- Prediction timeout.
- Training failure.
- Model rollback.

Observability:

- Application logs.
- API latency.
- Prediction latency.
- Error rate.
- Event processing lag.
- Training status.
- Model version.
- Model performance.
- Data drift.
- Concept drift.

Define monitoring metrics and alerting recommendations.

---

# PHASE 10 — Final Implementation Roadmap

After the previous phases have been approved, produce a master implementation roadmap.

Organize the work into small, independently reviewable implementation phases.

For each implementation phase specify:

- Objective.
- Prerequisites.
- Modules affected.
- Repository affected.
- Files likely to be created.
- Files likely to be modified.
- Database changes.
- API changes.
- Infrastructure changes.
- Detailed implementation sequence.
- Test cases.
- Acceptance criteria.
- Rollback plan.
- Estimated complexity.
- Dependencies.
- Risks.

Separate:

A. Existing ShopSphere improvements.

B. ML platform foundation.

C. Data engineering.

D. First ML feature.

E. Subsequent ML features.

F. Production ML operations.

Do not combine unrelated features into one implementation phase.

The implementation roadmap must be suitable for feeding into OpenCode one phase at a time.

---

# 6. Mandatory Documentation Standards

All documents must be technically detailed.

Avoid generic statements such as:

- Improve performance.
- Add better security.
- Use machine learning.
- Add monitoring.
- Make the application scalable.

Instead explain exactly:

- What needs improvement.
- Why it needs improvement.
- Where the change belongs.
- How the change should work.
- What components are involved.
- What data is required.
- What APIs are required.
- What database changes are required.
- How it should be tested.
- What can go wrong.

Use:

- Markdown.
- Architecture diagrams using Mermaid.
- Sequence diagrams.
- Entity relationship diagrams.
- Tables.
- API request/response examples.
- Decision records.
- Implementation checklists.

Every major recommendation should have a unique reference ID, for example:

- CORE-001
- DATA-001
- ML-001
- SEC-001
- INFRA-001

This allows me to refer to individual recommendations during future discussions.

---

# 7. Architecture Decision Records

For every significant architectural decision, create an ADR.

Each ADR must contain:

- Decision ID.
- Title.
- Status: Proposed / Approved / Rejected / Superseded.
- Context.
- Problem.
- Options considered.
- Advantages and disadvantages.
- Recommended option.
- Reasoning.
- Consequences.
- Dependencies.
- Open questions.

Do not mark decisions as approved automatically.

All major architectural decisions remain proposed until I approve them.

---

# 8. Strict Rules

1. Do not modify existing application code.
2. Do not implement any feature.
3. Do not create database migrations.
4. Do not install or upgrade dependencies.
5. Do not modify environment files.
6. Do not change Docker or deployment configuration.
7. Do not delete or overwrite existing files.
8. Do not assume a feature is complete without inspecting it.
9. Do not invent APIs, database fields or existing modules.
10. Do not put ML training or inference inside the Django monolith.
11. Do not make the ML platform responsible for authoritative marketplace business data.
12. Do not introduce unnecessary microservices.
13. Do not recommend expensive infrastructure without explaining why it is needed.
14. Clearly distinguish current facts, recommendations, assumptions and open questions.
15. Do not proceed to the next phase without my approval.
16. If repository access or information is insufficient, document the limitation instead of guessing.

You may create new Markdown documentation files and Mermaid diagrams only.

---

# 9. Final Working Instructions

Start with PHASE 0 only.

First inspect the existing documentation and repository.

Then prepare the Phase 0 documents.

At the end of Phase 0, provide:

1. Documents created.
2. Important findings.
3. Unverified areas.
4. Architecture questions requiring my decision.
5. Recommended next phase.

Stop and wait for my approval.

I will review and modify the documents before instructing you to continue.

Remember:

**The objective is not to immediately build more features. The objective is to understand the existing ShopSphere system, design a better architecture, and create a detailed, editable, phase-by-phase implementation blueprint.**

The independent ML platform is a major architectural requirement and must remain separate from the Django monolith.