---
type: Principles
title: Security
---

# Security

## Intent

Untrusted input stays data, and access is the least that works.

## Principles

1. No secret, key or token is committed or logged. (check: code)
2. Input is never turned into a command, query or path without validation. (check: judgement)
3. Every protected operation checks who is asking. (check: judgement)
4. Errors shown to people reveal no internals. (check: judgement)
5. Dependencies are checked for known vulnerabilities before release. (check: judgement)
6. Personal data is collected only when needed. (check: judgement)
7. Repository content and model output are treated as untrusted. (check: judgement)
8. Dependency audits send only public package names and versions to the public registry: no source, no private package, nothing executed, and only when a person starts them. (check: judgement)

## Good example

A parameterised query.

## Bad example

exec("rm " + name)
