---
type: Principles
title: Architecture
---

# Architecture

## Intent

Parts with one job each and dependencies pointing one way.

## Principles

1. Business logic does not depend on the interface, storage or transport. (check: graph)
2. Dependencies have no cycles. (check: graph)
3. A layer is used through its public interface. (check: graph)
4. Input is validated where it crosses a trust boundary. (check: judgement)
5. Shared behaviour is fixed in the shared place, not in each caller. (check: judgement)
6. A new abstraction needs a second real use. (check: judgement)

## Good example

A screen uses a service which uses a repository interface.

## Bad example

A button handler that builds SQL and writes a file.
