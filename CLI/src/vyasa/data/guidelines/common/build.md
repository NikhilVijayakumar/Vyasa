---
type: Principles
title: Build
---

# Build

## Intent

The same source gives the same build on any supported machine.

## Principles

1. One documented command builds from a clean checkout. (check: judgement)
2. Versions are locked. (check: code)
3. No path of one machine is in the source. (check: code)
4. A build never changes user data or configuration. (check: judgement)
5. Build output records the version and commit. (check: judgement)
6. Tests pass before a release build. (check: judgement)

## Good example

A build command that takes the target folder.

## Bad example

A build that works from one drive letter only.
