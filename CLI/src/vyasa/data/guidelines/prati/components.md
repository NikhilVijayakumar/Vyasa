---
type: Principles
title: Components
---

# Components

## Intent

Screens are built from Prati components.

## Principles

1. Components come from Prati where one exists. (check: code) (rule: prati/no-raw-mui)
2. A missing component is added to Prati. (check: judgement)
3. Components do not fetch data, validate or route. (check: judgement)
4. Loading, empty and error use the state components. (check: judgement)

## Good example

PageHeader imported from Prati.

## Bad example

A copied page header.
