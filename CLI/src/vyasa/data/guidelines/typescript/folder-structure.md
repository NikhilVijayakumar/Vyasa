---
type: Principles
title: Folder structure
---

# Folder structure

## Intent

Feature folders with clear public entry points.

## Principles

1. Imports go through a module's public entry. (check: graph)
2. There are no import cycles. (check: graph)
3. Tests sit beside the source or mirror it. (check: judgement)

## Good example

import { Order } from '../orders'

## Bad example

import from '../orders/internal/x'
