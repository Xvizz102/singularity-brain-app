---
id: checklist-agent-search
title: "Checklist: How an agent searches"
category: 23-agent-search
kind: checklist
tags: ["checklist"]
links: ["kb-task-to-query", "kb-short-stems", "kb-pick-tool", "kb-run-brief", "kb-empty-result", "kb-broad-result", "kb-checklist-trap", "kb-cite-id", "code-find-by-name", "code-find-by-error", "code-find-callers", "code-git-history", "code-narrow-scope", "code-stop-rule", "web-phrase-query", "web-operators", "web-primary-source", "web-check-date", "web-two-sources", "web-official-docs", "web-issues-search", "web-package-search", "web-asset-license", "files-list-then-read", "files-read-window", "logs-search", "mcp-discover-tools", "search-no-invented-links", "search-read-page", "search-change-query", "ref-search-in-base", "ref-search-in-code", "ref-search-on-web", "agent-untrusted-content", "no-invented-api", "agent-read-first"]
sources: []
---

- [ ] **Split the task into short queries** (`kb-task-to-query`): The first three results relate to the task.
- [ ] **Search by word stem and in two languages** (`kb-short-stems`): Compare the results of the two languages: the id sets differ.
- [ ] **Pick the knowledge tool by the question** (`kb-pick-tool`): Every applied rule was read via `get_note` or `brief`.
- [ ] **Run brief for a new task** (`kb-run-brief`): There is a `brief` call at the start of the task, or an explanation why it is unavailable.
- [ ] **Empty results: change the query, then say so** (`kb-empty-result`): At least two different queries before concluding "no".
- [ ] **Broad results: narrow with a filter** (`kb-broad-result`): No more than a few of the closest are taken into work.
- [ ] **Empty checklist reply: pick from available** (`kb-checklist-trap`): At the end of the task a checklist with a fitting title is gone through, or it is stated that there is none.
- [ ] **Cite the note id** (`kb-cite-id`): Every named id opens without error.
- [ ] **By name: files first, then lines** (`code-find-by-name`): There is a candidate list before reading.
- [ ] **By error: search the invariant part** (`code-find-by-error`): The place where the message is formed is found.
- [ ] **Find all callers before editing** (`code-find-callers`): The number of places found equals the number checked.
- [ ] **When and why: git history** (`code-git-history`): The commit that added it is named.
- [ ] **Narrow by path and type** (`code-narrow-scope`): Output fits on a screen or is reduced to a file list.
- [ ] **Know when to stop** (`code-stop-rule`): The search has a written conclusion.
- [ ] **Query from subject, version and symptom** (`web-phrase-query`): The query has the product name and the symptom.
- [ ] **Operators: quotes, site:, minus, dates** (`web-operators`): Operators do not work in every search tool: check that the domains in results are right.
- [ ] **Primary source instead of a retelling** (`web-primary-source`): The link leads to whoever is responsible for the fact.
- [ ] **Check date and version** (`web-check-date`): The answer names a version or date.
- [ ] **Verify disputed things in two independent sources** (`web-two-sources`): The sources have different authors and do not cite each other as the sole basis.
- [ ] **Find docs from the project root** (`web-official-docs`): The domain is confirmed by the package or repository.
- [ ] **Search a library error in issues** (`web-issues-search`): The end of the discussion and the version with the fix were read.
- [ ] **Check a package via the registry** (`web-package-search`): The repository from the registry exists and matches the expected one.
- [ ] **Images and fonts: license first** (`web-asset-license`): Every file has a link to its license.
- [ ] **List and search first, then read** (`files-list-then-read`): Before reading a big file you have the line number you need.
- [ ] **Long document: outline and window** (`files-read-window`): A "no" conclusion is made after searching the whole file.
- [ ] **In a log, find the first error and its surroundings** (`logs-search`): The first error by time is named.
- [ ] **MCP: tool list and schema first** (`mcp-discover-tools`): Every call matches the declared schema.
- [ ] **Do not invent links** (`search-no-invented-links`): Open every link before sending.
- [ ] **Do not answer from a result title** (`search-read-page`): You can show the place on the page.
- [ ] **Do not repeat the same query** (`search-change-query`): History has no two identical failed queries.
- [ ] **Search reference: a rule in the base** (`ref-search-in-base`): Walk through the steps.
- [ ] **Search reference: where an error comes from** (`ref-search-in-code`): Walk through the steps.
- [ ] **Search reference: a fact from the internet** (`ref-search-on-web`): Walk through the steps.
