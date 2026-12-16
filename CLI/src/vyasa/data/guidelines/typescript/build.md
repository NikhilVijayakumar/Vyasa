---
type: Principles
title: Build
---

# Build

## Intent

A typed, reproducible JavaScript build.

## Principles

1. The type check passes as part of the build. (check: judgement)
2. The lock file is committed and clean installs use it. (check: code)
3. Development tools are not shipped in the product. (check: judgement)

## Good example

npm ci && npm run build

## Bad example

npm install on a release machine.
