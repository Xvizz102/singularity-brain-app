---
id: markdown-sanitize
title: "Sanitize model output and Markdown"
category: 10-security
kind: do
tags: ["security", "xss", "llm"]
links: ["no-innerhtml", "prompt-injection"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html", "https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html"]
---

## Rule
HTML from Markdown is cleaned; external images from model replies do not load by themselves.

## Why
An image with data in its URL carries a secret away.

## Good
Render through a sanitizer and a URL allowlist.

## Bad
Model reply straight into the DOM.

## How to check
Insert `<img src=x onerror=alert(1)>`.
