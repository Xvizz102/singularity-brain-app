---
id: commercial/landing-page
name: landing-page
description: Builds a single page that gets a specific visitor to do one action, with headline, proof, form and measurement. Use for product launches, signups, bookings, downloads or ad campaigns.
branch: commercial
outputs: [landing page, sales page, signup page]
inputs: [the one action, who arrives and from where, what they get, price, proof]
tokens: 1644
sources:
  - https://unbounce.com/conversion-benchmark-report/
  - https://www.nngroup.com/articles/scrolling-and-attention/
  - https://www.nngroup.com/articles/homepage-design-principles/
  - https://web.dev/articles/defining-core-web-vitals-thresholds
  - https://www.w3.org/TR/WCAG22/
---

# Landing page

## Use when / Do not use when
Use when success is one measurable action.
Do not use for a whole company site with several audiences: use `official/company-site`.

## Inputs
Needed: the action (sign up, buy, book, download), the visitor and where they come from (ad, email, search, friend), what they get, the price or "free", and real proof. If proof is missing, omit that block and say so. If the source is unknown, assume a phone and a cold visitor who has never heard of the product.

## Stop reading
Steps 1 to 5 are enough to write the page. Read Done when before you report.

## Steps
1. Write one sentence: "<visitor> does <action> because <benefit>". Everything on the page serves it; delete what does not.
2. Hero, visible without scrolling on a 360x640 screen:
   - headline, 4 to 10 words, the outcome for the visitor: "Invoices sent in 30 seconds from your phone";
   - subheading, 1 to 2 sentences: what it is, for whom;
   - one button that names the action and result: "Create a free invoice", not "Get started";
   - one line that removes the main worry: "Free for 5 invoices a month. No card.";
   - a real screenshot or photo of the product in use.
   People spend about 57% of viewing time on the first screen.
3. Below, in this order: how it works in 3 steps; 3 benefits, each with a concrete detail; proof (quote with name and role, numbers with a date); price; 3 to 6 questions people ask before acting; the same button again.
4. Write at a 5th to 7th grade reading level: short sentences, common words. In Unbounce's 2024 data (41,000 pages) such pages converted at 11.1% against 5.3% for professional-level writing. Cut every sentence that does not help the decision.
5. Form: only the fields needed for the action (heuristic: email alone for signup). Each field has a visible `label`, the right `type` and `autocomplete`; errors appear next to the field and keep what was typed; the button shows progress and cannot submit twice; success says what happens next.
6. Design: one accent color used for the action button; 16px or larger body text; contrast at least 4.5:1; buttons at least 44px high on phones (platform convention); 8px spacing grid.
7. Mobile first. Most traffic is phones (83% of landing page visits in the same report).
8. Speed: LCP at most 2.5 s, CLS at most 0.1, INP at most 200 ms. Compress the hero image (under 200 KB, heuristic), set its size, do not lazy-load it.
9. Measure: record page view, button click, form error, success. Without these you cannot tell which part fails.

## Decisions
- If visitors come from an ad, the headline repeats the ad's promise in the same words.
- If the price is high or the product is new, add more proof and questions; if it is free and familiar, keep the page to one or two screens.
- If there is no screenshot, show the output of the product (a sample invoice), not an abstract illustration.
- If the action needs payment, show the total price before the button.
- If there are two audiences, make two pages.

## Do not
- Do not add a navigation menu or external links near the action. Every link is an exit.
- Do not invent testimonials, user counts, ratings or countdown timers. It is deceptive and in many countries illegal.
- Do not use more than one primary action. Two equal buttons make people choose neither.
- Do not use a carousel or autoplay video in the hero. The message moves away while being read.
- Do not write "revolutionary", "seamless", "all-in-one". They say nothing checkable.
- Do not put the only button at the very bottom.

## Example
```
Visitor sentence: A freelance electrician creates an invoice because the client pays sooner.

H1: Send an invoice before you leave the job
Sub: An invoicing app for tradespeople. Pick the client, add the work, send it by text.
Button: Create a free invoice
Under button: Free for 5 invoices a month. No card needed.
Image: phone screen with a filled invoice.

How it works: 1. Choose a client. 2. Add hours and parts. 3. Send by text or email.
Benefits: Saved price list, so you type a part once. Payment link in every invoice. Reminder after 7 days.
Proof: [[quote, name, trade]] (left out until real)
Price: Free up to 5 a month, then [[price]].
Questions: Do I need a computer? Can I add tax? Can I export for my accountant?
Button: Create a free invoice
```

## Done when
- [ ] First screen at 360x640 shows headline, button and the worry line.
- [ ] One primary action; the button text is identical everywhere.
- [ ] No unverified claim; missing facts are listed `[[placeholders]]`.
- [ ] Submitting empty, with a bad email, and twice in a row behaves as in step 5.
- [ ] The four events fire, checked in the console or network log.
- [ ] No horizontal scroll at 360px; every field has a label.
