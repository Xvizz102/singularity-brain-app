---
id: file-upload
title: "Uploads: allowlist and your own file name"
category: 10-security
kind: do
tags: ["security", "upload"]
links: ["validate-input-boundary"]
sources: ["https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html"]
---

## Rule
Allowed extensions, signature check, UUID name, storage outside webroot, size limit.

## Why
Content-Type can be forged.

## Good
`uploads-bucket/<uuid>.png`.

## Bad
`public/uploads/` + the original name.

## How to check
Upload `.html` and `shell.php.png`.
