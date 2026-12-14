# Vyasa inside Chakra

## Why
Vyasa is to be the development engine and to use the studio's shared AI employees instead of growing its own suite.

## What Changes
- Chakra builds Vyasa (`scripts/chakra-build.py`) as its own application, which also carries Riddhi.
- Hosted, the main process opens no window, returns plain data or errors, keeps its data in the folder Chakra gives it and
  uses the CLI built beside it.
- The standalone application is unchanged.

Out of scope: moving Vyasa's rules and agent runs onto the shared AI employees.

## Capabilities
### New Capabilities
- `chakra-hosting`: Vyasa runs as an application of the Chakra host.

## Knowledge References
None: no product behaviour or architecture of Vyasa changes.
