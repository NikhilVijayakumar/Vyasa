---
type: Principles
title: Folder structure
---

# Folder structure

## Intent

A src layout with layers that can be tested alone.

## Principles

1. Code is under src/<package> and tests under tests. (check: judgement)
2. Domain code imports no storage or framework code. (check: graph)
3. One module has one subject. (check: judgement)

## Good example

src/shop/domain, application, adapters

## Bad example

One main.py with everything.
