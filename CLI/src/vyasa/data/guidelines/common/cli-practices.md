---
type: Principles
title: Cli practices
---

# Cli practices

## Intent

A command a person and a program can both rely on.

## Principles

1. Results go to standard output and diagnostics to standard error. (check: judgement)
2. Each exit code has one stable meaning. (check: judgement)
3. Destructive actions are explicit and repeating a command is safe. (check: judgement)
4. No prompt blocks an automated run. (check: judgement)

## Good example

tool scan --json

## Bad example

A script that waits for Enter.
