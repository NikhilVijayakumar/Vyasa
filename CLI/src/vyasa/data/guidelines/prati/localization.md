---
type: Principles
title: Localization
---

# Localization

## Intent

Text comes from language files through the Prati language provider.

## Principles

1. No literal text in labels, placeholders, titles or accessible names. (check: code)
2. Components read text through the language hook. (check: judgement)
3. Every language has the same keys. (check: code) (rule: prati/language-keys-match)
4. The runtime gives no plurals, interpolation or right-to-left, so the app handles them where needed. (check: judgement)

## Good example

const { literal } = useLanguage()

## Bad example

aria-label="Save order"
