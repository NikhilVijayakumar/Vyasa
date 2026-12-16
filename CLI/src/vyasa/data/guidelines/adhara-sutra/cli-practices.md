---
type: Principles
title: Cli practices
---

# Cli practices

## Intent

One predictable protocol over standard streams.

## Principles

1. Standard output carries protocol messages only. (check: judgement)
2. Every payload is validated before execution. (check: judgement)
3. Failures have a stable code and no stack trace. (check: judgement)
4. A lost or timed out answer is unknown, not success. (check: judgement)

## Good example

A failure with a stable code.

## Bad example

A traceback on standard output.
