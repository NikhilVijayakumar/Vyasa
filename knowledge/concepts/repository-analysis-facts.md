---
type: Concept
title: Repository Analysis Facts
description: One flat, evidence-backed fact row per project that lets a person judge the health of a whole workspace; unknown is never reported as a pass or a fail.
tags: [analysis, health, facts, observation]
status: draft
generated: { by: claude/sonnet-5.5, at: 2026-12-03T00:00:00Z }
---

# Repository Analysis Facts

A person judging a workspace needs the same few facts about every project side by side: where it lives and comes from, what state and activity mark it has, how much code and documentation it holds, which languages and technologies it uses, which practices it follows (README, documentation, tests, agent instructions, specifications, a knowledge bundle) and when it last saw Git activity. Vyasa keeps these as one flat row per project, derived only from the index, so any grouping, count or list is computed from the same rows.

Each practice is three-valued: present, absent, or unknown. Absent is claimed only after a complete observation that was assessed for that practice; a partial, failed or never-assessed observation is unknown. Counts carry the status of the walk that produced them.

Git activity is read from the repository's own files as text and never by running Git, because repository configuration can start programs. The last commit time comes from the local record of commits; a repository with no such record (for example a fresh clone) has activity but no commit time, and says so. This is local evidence of work on this machine, not the project's full history.

A knowledge bundle is a top-level `knowledge/` folder holding a `profile.json`; it is recognized from names alone. See [Evidence and Provenance](evidence-and-provenance.md), [Deterministic Extraction](deterministic-extraction.md), [Untrusted Content](untrusted-content.md) and [Freshness and Staleness](freshness-and-staleness.md).

A repository's **stack** is the framework or engine it is built on, and when none is recognized, its main language. Frameworks and engines are recognized from what the repository declares (dependencies in manifests) or from the names of its project files (for example a Godot, Unreal or Unity project file), never by running anything. Libraries and tools (validation, testing, bundling) are kept apart from the stack so a stack comparison is not drowned in them. End-to-end tests and UI mockups are practices like any other: present, absent or unknown.

A repository that holds several components (for example an Electron front end and a Python back end in one Git folder) is still **one** repository with one row of facts. Its stack is the union of what its components declare, found by reading the manifest of each component (a bounded number, at limited depth, outside test, example, documentation and vendor folders) for technologies only; the facts also list the components so a person can see where each technology lives.
