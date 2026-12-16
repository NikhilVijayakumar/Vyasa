---
type: Principles
title: Security
---

# Security

## Intent

Browser and Node traps are closed.

## Principles

1. No eval or new Function. (check: code)
2. No raw HTML from untrusted data. (check: code)
3. Secrets never reach browser code. (check: judgement)

## Good example

Text rendered as text.

## Bad example

dangerouslySetInnerHTML with outside data.
