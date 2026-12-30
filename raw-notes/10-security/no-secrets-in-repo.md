---
id: no-secrets-in-repo
title: "No secrets in the repository"
category: 10-security
kind: dont
tags: ["security", "secrets"]
links: ["config-in-env", "rotate-leaked-secret"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html", "https://12factor.net/config"]
---

## Rule
Keys and passwords are not committed and do not get into the client bundle.

## Why
git history and the bundle are readable by anyone with a copy.

## Good
Secret in a secrets manager, `.env.example` in the repo.

## Bad
`const API_KEY = "sk-..."`.

## How to check
`gitleaks detect` in CI.
