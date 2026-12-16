---
type: Principles
title: Typescript
---

# Typescript

## Intent

Types that catch mistakes before running.

## Principles

1. Strict mode is on. (check: code)
2. No any without a reason. (check: code)
3. Data from outside is checked before it is trusted as a type. (check: judgement)
4. Exported functions have explicit return types. (check: code)
5. Unions model states instead of many booleans. (check: judgement)

## Good example

type State = 'idle' or 'loading' or 'ready'

## Bad example

const data: any = await response.json()
