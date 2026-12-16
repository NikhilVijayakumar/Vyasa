---
type: Principles
title: Architecture
---

# Architecture

## Intent

Protocols first and configuration injected.

## Principles

1. Dependencies point at protocols, not concrete infrastructure. (check: judgement)
2. Domain code has no storage or logging dependency. (check: graph)
3. Implementation classes receive validated models and never parse files. (check: judgement)

## Good example

def __init__(self, settings: CrewSettings)

## Bad example

yaml.safe_load inside a service
