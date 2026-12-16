---
type: Principles
title: Architecture
---

# Architecture

## Intent

Repository, view model and view are separate.

## Principles

1. A view does not import a repository. (check: graph) (rule: astra/view-not-repository)
2. Files do not import each other in a cycle. (check: graph) (rule: astra/no-import-cycles)
3. Transport calls live only in repositories. (check: judgement)
4. Astra brings no UI library: design, language and storage come from the consumer. (check: judgement)

## Good example

const { state } = useOrders()

## Bad example

axios.get() inside a view
