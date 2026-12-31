---
id: shared/security-review
name: security-review
description: Traces untrusted input to dangerous operations and reports only what can actually be exploited. Use for login, permissions, uploads, user input, secrets, new dependencies, or features that call an AI model.
branch: shared
inputs: [code or diff, who the users are, what is worth stealing]
tokens: 1187
sources:
  - https://github.com/addyosmani/agent-skills/blob/abeb209c43eb9fff62ab078d48c16d8d11d6257c/skills/security-and-hardening/SKILL.md
---

# Review code for security holes

## Use when / Do not use when
Use for defensive review of code you are allowed to work on. General quality review is `shared/review-code`.

## Inputs
- The code, its users and roles, and what it protects (accounts, money, personal data, the user's machine).

## Stop reading
This file is enough. Framework-specific rules: check the framework's own security docs.

## Steps
1. List entry points where data arrives from outside: requests, files, uploads, webhooks, pages fetched from the web, messages, model output.
2. For each, follow the data to a dangerous operation: database query, shell, file path, HTML, redirect, outgoing request, eval.
3. Check the defence on that path (table below).
4. For each action on a record, check the server verifies this user may touch this record, not only that they are logged in.
5. Search for secrets in code and history: keys, tokens, passwords, private keys.
6. Check new dependencies: exact name, maintenance, install scripts, audit result.
7. Report: severity, location, attack in one sentence, fix.

## Decisions
| Risk | Required defence |
|---|---|
| SQL | parameters, never string building |
| Shell | argument list without a shell |
| File path | resolve links, then require it to be inside an allowed root |
| HTML | framework escaping; raw HTML only through an allowlist sanitizer |
| URL fetched by server | allow only http(s), reject private and link-local addresses, do not follow redirects blindly |
| Upload | size cap, type from content, not from extension |
| Passwords | argon2, scrypt or bcrypt |
| Session cookie | HttpOnly, Secure, SameSite |
| Login | rate limit |

- If the input is a constant or set by the operator, it is not attacker input: do not report it.
- If you cannot tell where a value comes from, report it as "needs checking", not as a hole.
- AI features: model output is untrusted input; text from pages, files and tools can carry instructions; enforce permissions in code, not in the prompt; confirm destructive actions with a person.
- A secret that reached a remote is compromised: rotate it first, then clean history.

Severity: High = anyone, or any normal user, can read or change what is not theirs, or run code. Medium = needs an unusual condition or a second flaw. Low = hardening with no shown attack; keep it to one line.
Also check: error messages do not reveal internals; logs hold no passwords or tokens; one user cannot exhaust the service (size and count limits, timeouts); redirects go only to known addresses.

## Do not
- Do not report by pattern alone (seeing `innerHTML` with a constant string): trace the source first.
- Do not run attacks against systems you do not own.
- Do not print found secrets in full.
- Do not rely on checks in the browser; the attacker skips the browser.
- Do not run `audit fix --force`: it can swap in breaking versions.

## Example
```
High  api/files.ts:17  GET /file?name= joins the name onto uploads/ without checking.
      name=../../.env returns the server's secrets.
      Fix: resolve the real path and reject it unless it starts with the uploads directory plus a separator.
Needs checking  jobs/import.ts:30  URL from the queue is fetched; could not find who writes the queue.
```

## Done when
- Every entry point is listed with a verdict.
- Every High finding has a concrete input that exploits it.
- You stated what was out of reach (infrastructure, secrets store).
