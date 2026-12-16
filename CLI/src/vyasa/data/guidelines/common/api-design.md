---
type: Principles
title: Api design
---

# Api design

## Intent

Predictable, versioned and safe to evolve.

## Principles

1. Names and shapes are consistent across endpoints. (check: judgement)
2. Errors carry a stable code and a safe message. (check: judgement)
3. Input is validated against a schema. (check: judgement)
4. A breaking change needs a new version and a migration note. (check: judgement)
5. Lists are bounded and paged. (check: judgement)

## Good example

An error with a stable code.

## Bad example

200 OK with "something went wrong"
