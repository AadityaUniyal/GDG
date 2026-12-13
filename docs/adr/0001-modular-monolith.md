# ADR-0001: Modular monolith on Next.js and PostgreSQL

- **Status:** Accepted (Phase 0)
- **Date:** 2026-12-13

## Context

The portal must survive registration spikes (an estimated design target of 300 writes/s for 2 minutes, see
DESIGN.md §4), never oversell seats, and be maintainable by a student team that changes every year.

## Decision

One deployable Next.js application, split internally into domain modules (`modules/*`) with enforced import
boundaries, backed by one PostgreSQL database. Registration consistency comes from single atomic SQL statements
and database constraints; side effects go through a transactional outbox.

## Alternatives considered

- **Microservices:** registration needs one transaction across events, registrations and the outbox. Splitting
  services means distributed transactions, more deploy pipelines and more ops than the team can carry, with no
  scaling benefit at this size.
- **Firebase / Firestore:** viable and Google-aligned, but the data is relational; capacity limits, exports and
  reporting are simpler with SQL constraints and joins.
- **Static site + Google Forms:** no capacity limits, waitlists, check-in or certificates.

## Consequences

- Simple local setup, one CI pipeline, one deploy.
- Module boundaries must be kept by lint rules and review; without them this becomes a tangled monolith.
- Revisit if one module needs a different runtime or scales very differently (e.g. heavy image processing).
