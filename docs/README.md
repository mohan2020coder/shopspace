# ShopSphere Architecture & Planning Docs

## Purpose
This `docs/` tree contains the Phase 0-10 architecture audit, improvement roadmap, and independent ML platform design for ShopSphere. These are **design/planning documents only**; no application code, migrations, Docker config, or dependencies were changed as part of this documentation work.

## Existing Project Docs (preserved)
- `api-documentation.md` - existing API notes
- `architecture.md` - existing architecture summary
- `database-design.md` - existing DB notes
- `deployment-guide.md` - existing deployment notes
- `development-setup.md` - existing setup notes
- `phase-progress.md` - implementation progress checklist (source of claimed completion)
- `CHANGELOG.md`, `learning-notes.md`, `security.md` - existing project notes

## New Document Set (this assignment)
Read in order:

1. **Phase 0 - Discovery (current state)**
   - `architecture-audit/phase-0-current-system-inventory.md` (Document 0.1)
   - `diagrams/phase-0-architecture-diagrams.md` (Document 0.2)
   - `architecture-audit/phase-0-implementation-verification.md` (Document 0.3)
   - `architecture-audit/phase-0-risks-and-technical-debt.md` (Document 0.4)
2. **Phase 1 - Core Architecture Audit** (pending approval)
   - `architecture-audit/phase-1-core-architecture-audit.md` (to be created after Phase 0 approval)
3. **Phase 2 - Improved Core Platform Architecture** (pending)
4. **Phase 3 - Independent ML Platform Requirements/Architecture** (pending)
5. **Phase 4 - Data Collection & Data Architecture** (pending)
6. **Phase 5 - ML Use Case Evaluation & Prioritization** (pending)
7. **Phase 6 - ML Platform Technology Stack** (pending)
8. **Phase 7 - ML Feature Implementation Blueprints** (pending)
9. **Phase 8 - Independent ML Deployment & DevOps** (pending)
10. **Phase 9 - Security, Reliability & Observability** (pending)
11. **Phase 10 - Final Implementation Roadmap** (pending)

Supporting folders (populated in later phases): `improvement-roadmap/`, `ml-platform/`, `data-architecture/`, `security/`, `infrastructure/`, `implementation-blueprints/`, `decisions/`.

## Conventions
- Recommendation IDs: `CORE-###`, `DATA-###`, `ML-###`, `SEC-###`, `INFRA-###`, `API-###`, `DB-###`, `OPS-###`.
- ADRs: `decisions/ADR-###-title.md`, status `Proposed` unless explicitly approved by owner.
- Evidence cites repo paths (`path:line` where useful). Facts are labeled as **Verified**, **Observed gap**, **Assumption**, or **Unknown**.
- No decision is implemented without explicit owner approval.

## Status Tracker
See `PROJECT_ARCHITECTURE_STATUS.md`.

## Implementation Docs (all phases)
See implementation-blueprints/README.md for the full what/how implementation plan (P0-P13).

