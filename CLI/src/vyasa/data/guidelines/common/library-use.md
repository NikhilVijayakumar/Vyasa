---
type: Principles
title: Library use
---

# Library use

## Intent

Few dependencies, used as intended.

## Principles

1. Prefer the standard library and existing dependencies to a new one. (check: judgement)
2. Every dependency is declared with a version constraint. (check: code)
3. A library is used through its public interface. (check: graph)
4. A dependency with a known vulnerability is updated or recorded with a reason. (check: judgement)

## Good example

The platform date input.

## Bad example

A date picker package added for one field.
