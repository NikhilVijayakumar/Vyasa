---
type: Principles
title: Localization
---

# Localization

## Intent

Every word a person reads can be translated without changing code.

## Principles

1. No literal user-visible text, including accessible names and errors. (check: code)
2. Every language has the same keys. (check: code)
3. Layouts tolerate longer text. (check: judgement)
4. Sentences are not built by joining fragments. (check: judgement)
5. Dates, numbers and plurals follow the active language. (check: judgement)

## Good example

A label taken from the language file.

## Bad example

"Save " + count + " orders"
