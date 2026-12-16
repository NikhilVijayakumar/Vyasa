---
type: Principles
title: Build
---

# Build

## Intent

A CLI and bridge that ship together and declare their protocol.

## Principles

1. The packaged runtime is found by configuration, not from PATH. (check: judgement)
2. The protocol version is checked at handshake. (check: judgement)
3. The packaged application is tested, not only development mode. (check: judgement)

## Good example

A runtime manifest beside the application.

## Bad example

Starting whatever Python is on PATH.
