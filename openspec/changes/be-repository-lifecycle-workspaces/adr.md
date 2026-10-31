# Decision: local activity is an independent designation

Status: proposed. Store a nullable user-managed local designation separately from observed availability and project-declared lifecycle. This avoids scanner overwrites and does not claim authority over the canonical profile. Alternatives of overloading `state` or rewriting the project profile would erase distinctions or modify repository-owned files. Unmarked projects remain unknown. Shared synchronization and conflict resolution remain out of scope.
