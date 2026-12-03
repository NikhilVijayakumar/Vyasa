# Design: be-project-code-docs-filters

Two more clauses in `search_projects`, built from fixed strings with no bound values, next to `documentation_only`, over the same join (latest
observation of an active checkout, complete, count not null). `SEARCH_FIELDS` in the runtime app lists the new names. The CLI `query search` is unchanged
(`documentation_only` is not a CLI option either). Tests extend `test_composition_query.py` and `test_adhara_runtime.py`.
