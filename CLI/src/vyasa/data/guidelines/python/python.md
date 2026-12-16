---
type: Principles
title: Python
---

# Python

## Intent

Typed, readable Python with pure logic apart from input and output.

## Principles

1. Every public function has parameter and return types. (check: code)
2. No Any without a reason. (check: code)
3. Structured data is a model or dataclass, not a loose dictionary. (check: judgement)
4. No bare except; errors are specific and keep their cause. (check: code)
5. Paths use pathlib. (check: judgement)
6. Importing a module has no side effect. (check: judgement)

## Good example

def load(path: Path) -> Config

## Bad example

A bare except that passes.
