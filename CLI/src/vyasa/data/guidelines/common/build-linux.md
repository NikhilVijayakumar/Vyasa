---
type: Principles
title: Build linux
---

# Build linux

## Intent

Installs and runs on a supported Linux distribution.

## Principles

1. Data follows the XDG folders. (check: judgement)
2. Scripts have a shebang, LF endings and execute permission. (check: code)
3. File names are treated as case sensitive. (check: judgement)
4. Supported distributions and required system packages are stated. (check: judgement)

## Good example

Data under the XDG data folder.

## Bad example

A script with CRLF endings.
