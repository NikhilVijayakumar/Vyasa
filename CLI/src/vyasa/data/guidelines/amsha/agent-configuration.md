---
type: Principles
title: Agent configuration
---

# Agent configuration

## Intent

Agents and tasks are configuration.

## Principles

1. Agents and tasks are defined in YAML; tools and skills are declared by name. (check: judgement)
2. Defaults live in the model, then the file, then the environment. (check: judgement)
3. A missing required setting is an error, never a prompt. (check: judgement)
4. Each agent has only the tools it needs. (check: judgement)

## Good example

agents.yaml with named tools

## Bad example

A persona written in code.
