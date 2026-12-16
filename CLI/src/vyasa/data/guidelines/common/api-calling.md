---
type: Principles
title: Api calling
---

# Api calling

## Intent

Calls live in one layer and every result has one shape.

## Principles

1. Screens never call the network directly. (check: graph)
2. Every call handles loading, failure and a late answer. (check: judgement)
3. Timeouts are set and retry is automatic only when repeating is safe. (check: judgement)
4. An unknown outcome is reported as unknown, never as success. (check: judgement)

## Good example

A repository call returning a result object.

## Bad example

fetch() inside a click handler
