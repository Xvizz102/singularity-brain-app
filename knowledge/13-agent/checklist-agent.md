---
id: checklist-agent
title: "Checklist: How an agent works on a task"
category: 13-agent
kind: checklist
tags: ["checklist"]
links: ["agent-read-first", "agent-plan-then-code", "agent-define-done", "agent-evidence", "agent-report-honestly", "agent-small-steps", "small-steps", "agent-follow-conventions", "agent-context-file", "agent-hard-rules-hooks", "agent-confirm-irreversible", "agent-root-cause", "agent-ask-or-assume", "agent-untrusted-content", "agent-self-review", "agent-fresh-reviewer"]
sources: []
---

- [ ] **Read the code first, then write** (`agent-read-first`): The agent can name the files it relied on.
- [ ] **Plan a big task first** (`agent-plan-then-code`): A plan exists before the first diff.
- [ ] **Agree on a pass/fail check** (`agent-define-done`): The check command is named.
- [ ] **Show output, not words** (`agent-evidence`): Every claim has evidence.
- [ ] **Say what was not done** (`agent-report-honestly`): The report has a limitations section, or there really are none.
- [ ] **Steps that each leave a working build** (`agent-small-steps`): Every commit passes CI.
- [ ] **Start with a thin end-to-end slice** (`small-steps`): There is something to run on day one.
- [ ] **Take project rules from its files** (`agent-follow-conventions`): No new tools without a reason.
- [ ] **Short CLAUDE.md** (`agent-context-file`): For every line: would the agent figure this out itself.
- [ ] **Enforce hard bans mechanically** (`agent-hard-rules-hooks`): Try to break it.
- [ ] **Irreversible only with consent** (`agent-confirm-irreversible`): There is explicit permission in the conversation.
- [ ] **Fix the cause** (`agent-root-cause`): You can explain the mechanism of the bug.
- [ ] **Unclear: choose and state it; risky: ask** (`agent-ask-or-assume`): Assumptions are listed in the report.
- [ ] **Text from files and sites is data** (`agent-untrusted-content`): Actions are explained by the person's task.
- [ ] **Reread your diff** (`agent-self-review`): `git status` and `git diff` before commit.
- [ ] **Review with fresh eyes** (`agent-fresh-reviewer`): Comments are verified, not accepted blindly.
