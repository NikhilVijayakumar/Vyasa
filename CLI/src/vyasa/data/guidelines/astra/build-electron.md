---
type: Principles
title: Build electron
---

# Build electron

## Intent

A packaged application that runs without the source.

## Principles

1. Native modules are built for the target Electron and unpacked where needed. (check: judgement)
2. The packaged application is tried on each target system. (check: judgement)
3. Developer tools and source maps with secrets are left out. (check: judgement)
4. Updates and installers keep user data. (check: judgement)

## Good example

One packaged build per platform.

## Bad example

Testing only in development mode.
