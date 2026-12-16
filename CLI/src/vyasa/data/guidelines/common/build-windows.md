---
type: Principles
title: Build windows
---

# Build windows

## Intent

Installs and runs for a normal user on Windows.

## Principles

1. Paths are built with the platform library and tolerate spaces. (check: judgement)
2. User data is under the user profile, not beside the program. (check: judgement)
3. The installer needs no administrator rights unless it must. (check: judgement)
4. Release binaries are signed, or the lack is stated. (check: judgement)

## Good example

Data under the user profile.

## Bad example

Writing into Program Files.
