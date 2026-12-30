---
id: checklist-accessibility
title: "Checklist: Accessibility"
category: 08-accessibility
kind: checklist
tags: ["checklist"]
links: ["native-elements-first", "keyboard-all", "no-keyboard-trap", "focus-visible", "focus-not-obscured", "target-size", "alt-text", "no-text-in-image", "name-role-value", "status-messages", "dialog-native", "page-language", "redundant-entry", "accessible-auth", "autocomplete-tokens", "zoom-200", "link-purpose"]
sources: []
---

- [ ] **Native HTML before ARIA** (`native-elements-first`): Search for `onClick` on `div` and `span`.
- [ ] **Everything works from the keyboard** (`keyboard-all`): Put the mouse away and complete the main scenario.
- [ ] **No focus traps** (`no-keyboard-trap`): Tab and Shift+Tab through the whole page.
- [ ] **Focus is visible** (`focus-visible`): `grep -r "outline: *none"` and walk through with Tab.
- [ ] **Focus not hidden under a header** (`focus-not-obscured`): Tab through the page with the banner open.
- [ ] **Target at least 24x24** (`target-size`): Measure the hit area in DevTools.
- [ ] **alt by meaning, empty for decoration** (`alt-text`): `img:not([alt])` in the console.
- [ ] **Do not bake text into images** (`no-text-in-image`): Select the text with the mouse.
- [ ] **An icon button has a name** (`name-role-value`): Accessibility tree: no empty names.
- [ ] **Announce statuses without moving focus** (`status-messages`): NVDA or VoiceOver: the status is spoken.
- [ ] **Modal via dialog.showModal()** (`dialog-native`): Tab in an open modal does not go to the background; Escape closes it.
- [ ] **Declare the page language** (`page-language`): Look at the attribute on `html`.
- [ ] **Do not ask for the same input twice** (`redundant-entry`): Go through checkout and mark repeats.
- [ ] **Allow pasting passwords and codes** (`accessible-auth`): Paste a password from a manager.
- [ ] **Correct autocomplete** (`autocomplete-tokens`): The browser offers to fill in.
- [ ] **Works at 200% zoom** (`zoom-200`): Ctrl and + up to 200%.
- [ ] **A link is clear on its own** (`link-purpose`): Write out all links as a list.
