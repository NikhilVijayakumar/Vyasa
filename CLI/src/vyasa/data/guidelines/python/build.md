---
type: Principles
title: Build
---

# Build

## Intent

An isolated, reproducible Python build.

## Principles

1. pyproject.toml is the single source of dependencies and version. (check: code)
2. Work and builds use a virtual environment, never the global Python. (check: judgement)
3. Data files needed at run time are declared and included. (check: judgement)
4. A packaged program starts without a development checkout. (check: judgement)

## Good example

python -m venv .venv

## Bad example

pip install into the system Python.
