---
type: Principles
title: Electron
---

# Electron

## Intent

The renderer is not trusted.

## Principles

1. The renderer imports no Node or Electron module. (check: code) (rule: astra/renderer-no-node)
2. The renderer does not import main process code. (check: graph) (rule: astra/renderer-not-main)
3. Context isolation is on and Node integration off. (check: judgement)
4. The preload exposes only approved operations and main checks every input. (check: judgement)

## Good example

exposeInMainWorld('api', { listOrders })

## Bad example

exposeInMainWorld('ipc', ipcRenderer)
