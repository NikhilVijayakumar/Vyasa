---
type: Principles
title: Security
---

# Security

## Intent

Python specific traps are closed.

## Principles

1. No shell=True with external input. (check: code)
2. No eval, exec or pickle on untrusted data. (check: code)
3. YAML is loaded safely. (check: code)
4. SQL uses parameters. (check: judgement)

## Good example

subprocess.run(["git", "status"])

## Bad example

subprocess.run(command, shell=True)
