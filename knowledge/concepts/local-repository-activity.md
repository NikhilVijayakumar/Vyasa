---
type: Concept
title: Local Repository Activity
description: A person's local activity designation is separate from scan availability and project-declared lifecycle.
tags: [repository, activity, ownership, local]
status: draft
generated: { by: codex/gpt-6, at: 2026-10-31T00:00:00Z }
---

# Local Repository Activity

A person can classify an indexed project as active or inactive for their local inventory. An unclassified project has an unknown designation. This designation is a human-managed local annotation, separate from checkout availability, index freshness, and lifecycle declared by a project profile. A scan cannot infer or overwrite it. Changing the designation does not modify a repository, delete an index entry, or assert that the repository is inaccessible. A local designation is not a shared portfolio or canonical project declaration.

By default a repository's activity is derived from evidence rather than from a mark: it is active when its last git commit or its last file change is newer than the activity window of its workspace (a number of days the owner sets, two weeks unless changed), inactive when the newest evidence is older, and unknown when there is none. A mark set by a person is an override that always wins and can be cleared to return to the derived answer. The derived answer is computed when asked from the latest scan, so it changes with the window and with time, and a scan can never overwrite a mark.
