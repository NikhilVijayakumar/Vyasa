## Purpose

Report, for each scanned checkout, when it last saw Git activity on this machine, from the repository's own files and without running Git.

## ADDED Requirements

### Requirement: Git activity is read from files

The system SHALL read the last commit time and the last activity time of a checkout from the final entries of `.git/logs/HEAD` as text, bounded in size, without following links and without running Git. The last commit time is that of the newest entry whose message begins with `commit`; the last activity time is that of the newest entry of any kind.

#### Scenario: A repository with commits

- **GIVEN** a `.git/logs/HEAD` whose newest commit entry is at time T1 and whose newest entry overall is at T2
- **WHEN** the checkout is scanned
- **THEN** the observation records last commit T1, last activity T2 and status `observed`

#### Scenario: A fresh clone

- **GIVEN** a reflog with only a clone entry
- **WHEN** the checkout is scanned
- **THEN** last commit is null, last activity is the clone time and status is `observed`

#### Scenario: No reflog

- **GIVEN** a `.git` directory with no `logs/HEAD`
- **WHEN** the checkout is scanned
- **THEN** both times are null and status is `none`

#### Scenario: Unreadable, linked or oversized

- **GIVEN** a `.git` that is a link or a pointer file, or a reflog that is unreadable
- **WHEN** the checkout is scanned
- **THEN** both times are null and status is `unavailable`

#### Scenario: A large reflog

- **GIVEN** a reflog larger than the read bound
- **WHEN** the checkout is scanned
- **THEN** only the final bounded part is read and the newest entries are still found

#### Scenario: Malformed lines

- **GIVEN** reflog lines that lack a valid time
- **THEN** they are ignored and never abort the scan

### Requirement: Git activity is stored with the observation

The system SHALL store the times and status with the checkout's language observation. An observation made before this change, or a failed one, SHALL have no git assessment, which is unknown and never `none`.

#### Scenario: Older observation

- **GIVEN** an index scanned before this change
- **WHEN** facts are read
- **THEN** git activity is unknown for those checkouts until rescanned
