---
type: Principles
title: Folder structure
---

# Folder structure

## Intent

A reader can guess where something lives.

## Principles

1. Folders are grouped by feature or layer, one way per repository. (check: judgement)
2. Tests, documents and configuration have their own predictable places. (check: judgement)
3. Generated output and dependencies are never committed. (check: code)
4. Names say what a thing is, without project jargon. (check: judgement)

## Good example

src/features/orders/{view,viewmodel,repository}

## Bad example

src/misc/utils2/newStuff
