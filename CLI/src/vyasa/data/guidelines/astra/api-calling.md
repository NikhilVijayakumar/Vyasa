---
type: Principles
title: Api calling
---

# Api calling

## Intent

ApiService on the web and IpcService in Electron, with one response shape.

## Principles

1. Repositories call the web through ApiService, not axios or fetch. (check: code)
2. Electron calls go through IpcService and the preload bridge. (check: judgement)
3. Errors are read from the response flags and errorCode. (check: judgement)
4. No hook cancels a request, so late answers are handled. (check: judgement)

## Good example

await ipc.invoke('orders:list')

## Bad example

window.electron.ipcRenderer.invoke()
