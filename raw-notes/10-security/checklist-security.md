---
id: checklist-security
title: "Checklist: Security"
category: 10-security
kind: checklist
tags: ["checklist"]
links: ["no-secrets-in-repo", "rotate-leaked-secret", "validate-server-side", "authz-every-request", "parameterized-queries", "least-privilege-db", "no-innerhtml", "markdown-sanitize", "url-scheme-allowlist", "csp-strict", "csrf-protection", "session-cookies", "no-token-localstorage", "password-hashing", "auth-password-rules", "uniform-auth-errors", "rate-limit-login", "safe-error-responses", "no-sensitive-logs", "file-upload", "ssrf-guard", "prompt-injection", "verify-dependency-exists", "lockfile"]
sources: []
---

- [ ] **No secrets in the repository** (`no-secrets-in-repo`): `gitleaks detect` in CI.
- [ ] **Leaked secret: revoke it** (`rotate-leaked-secret`): The old key returns 401.
- [ ] **Checks on the server** (`validate-server-side`): Forge the request with curl.
- [ ] **Check rights to the specific object every time** (`authz-every-request`): Test: user B requests object A and is refused.
- [ ] **Parameterized queries only** (`parameterized-queries`): grep for template strings with SELECT.
- [ ] **Minimum database rights for the app** (`least-privilege-db`): Look at the grants.
- [ ] **Never insert foreign data via innerHTML** (`no-innerhtml`): grep `innerHTML|dangerouslySetInnerHTML`.
- [ ] **Sanitize model output and Markdown** (`markdown-sanitize`): Insert `<img src=x onerror=alert(1)>`.
- [ ] **Only http and https in href** (`url-scheme-allowlist`): Enter `javascript:alert(1)`.
- [ ] **Content-Security-Policy on all responses** (`csp-strict`): Look at the response header.
- [ ] **Framework CSRF protection** (`csrf-protection`): Submit the form from another origin.
- [ ] **Session cookie with flags** (`session-cookies`): DevTools, Application, Cookies.
- [ ] **No tokens in localStorage** (`no-token-localstorage`): grep `localStorage` next to `token`.
- [ ] **Hash passwords with Argon2id** (`password-hashing`): Hash prefix `$argon2id$` and the parameters.
- [ ] **Password: length, not special characters** (`auth-password-rules`): Try 64 characters and unicode.
- [ ] **One sign-in error for all cases** (`uniform-auth-errors`): Compare the responses for both cases.
- [ ] **Throttle guessing per account** (`rate-limit-login`): 20 wrong passwords in a row.
- [ ] **Return a generic message and an error id** (`safe-error-responses`): Trigger a 500 on a production-like stand.
- [ ] **Do not log passwords or tokens** (`no-sensitive-logs`): grep the logs of a test login.
- [ ] **Uploads: allowlist and your own file name** (`file-upload`): Upload `.html` and `shell.php.png`.
- [ ] **SSRF protection** (`ssrf-guard`): Submit `http://169.254.169.254/`.
- [ ] **A filter is not a boundary, permissions are** (`prompt-injection`): Put "delete everything" into a document and check.
- [ ] **Check a package before installing it** (`verify-dependency-exists`): Every new dependency has a link to its repository.
- [ ] **Lockfile in the repository** (`lockfile`): CI fails on mismatch.
