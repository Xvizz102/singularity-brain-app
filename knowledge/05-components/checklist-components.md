---
id: checklist-components
title: "Checklist: Components and states"
category: 05-components
kind: checklist
tags: ["checklist"]
links: ["all-states", "empty-states", "loading-feedback", "skeleton-vs-spinner", "confirm-destructive", "undo-over-confirm", "form-labels", "no-placeholder-label", "form-single-column", "short-forms", "error-next-to-field", "keep-input-on-error", "validate-after-input", "disabled-avoid", "button-hierarchy", "long-strings", "design-tokens", "ref-login", "ref-table", "ref-settings", "ref-form", "ref-chat", "ref-search", "ref-product-card", "ref-checkout", "ref-empty-screen", "ref-error-screen", "ref-modal", "ref-toasts", "ref-file-upload"]
sources: []
---

- [ ] **A component has all states** (`all-states`): Open every state in Storybook or by test.
- [ ] **An empty state leads to action** (`empty-states`): Log in as a new user.
- [ ] **Respond to an action within 100 ms** (`loading-feedback`): Throttling Slow 4G and click through.
- [ ] **The right loading indicator** (`skeleton-vs-spinner`): Check a fast and a slow request.
- [ ] **Confirm only serious actions** (`confirm-destructive`): List all dialogs: each has an irreversible consequence.
- [ ] **Undo beats asking** (`undo-over-confirm`): Delete and restore an item.
- [ ] **Every field has a visible label** (`form-labels`): Clicking the label focuses the field.
- [ ] **Placeholder does not replace a label** (`no-placeholder-label`): Fill in the form: it is still clear what is where.
- [ ] **Form in one column** (`form-single-column`): Walk through with Tab: order is top to bottom.
- [ ] **Remove extra fields** (`short-forms`): For every field name what breaks without it.
- [ ] **Error next to the field** (`error-next-to-field`): Submit an empty form.
- [ ] **Keep input on error** (`keep-input-on-error`): Submit with one error and with the network off.
- [ ] **Do not validate too early** (`validate-after-input`): Type the first character: no error.
- [ ] **Avoid disabled buttons** (`disabled-avoid`): Every disabled has a visible reason.
- [ ] **A dangerous action looks different** (`button-hierarchy`): Check the spacing and label of dangerous buttons.
- [ ] **Survive long text** (`long-strings`): Plug in 100 characters without spaces.
- [ ] **Tokens instead of magic values** (`design-tokens`): A linter for raw values.
- [ ] **Reference: sign-in** (`ref-login`): Pasting a password works; a password manager fills both fields.
- [ ] **Reference: table** (`ref-table`): No horizontal page scroll at 375.
- [ ] **Reference: settings** (`ref-settings`): Deletion is separated by a line and requires confirmation.
- [ ] **Reference: form with errors** (`ref-form`): Submit empty: focus lands on the summary, the link leads to the field.
- [ ] **Reference: chat with a model** (`ref-chat`): Enter sends, Shift+Enter breaks the line; the log does not jump if the user has scrolled up.
- [ ] **Reference: search with results** (`ref-search`): The result count is announced via `role="status"`.
- [ ] **Reference: product card** (`ref-product-card`): A long name wraps, the price does not drift.
- [ ] **Reference: checkout** (`ref-checkout`): No field is asked twice; the server computes the amount.
- [ ] **Reference: empty screen** (`ref-empty-screen`): A new user understands what to press.
- [ ] **Reference: error screen** (`ref-error-screen`): There is an action, and it is clear what was lost or saved.
- [ ] **Reference: modal window** (`ref-modal`): The background does not get focus; focus returns after closing.
- [ ] **Reference: notifications** (`ref-toasts`): A screen reader reads the text without focus moving.
- [ ] **Reference: file upload** (`ref-file-upload`): Everything works from the keyboard; limits are visible before picking.
