---
type: Principles
title: Architecture
---

# Architecture

## Intent

Applications register actions, keep layers apart and use managed connectors, jobs and state.

## Principles

1. An application registers its actions; unknown ones never run. (check: judgement)
2. Layer boundaries hold. (check: graph)
3. External systems are reached through managed connectors. (check: judgement)
4. Long work runs as managed jobs. (check: judgement)
5. adhara verify reports no failure. (check: judgement)

## Good example

A registered action.

## Bad example

A handler that spawns its own threads.
