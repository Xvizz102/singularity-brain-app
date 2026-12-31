---
id: commercial/client-quote
name: client-quote
description: Writes a priced quote or offer to a client from a rate card and messy notes, with line items, discounts, deposits, dates and deadlines. Use when money and dates in a client letter must be exactly right.
branch: commercial
outputs: [quote, quotation, price offer, estimate, proposal with prices]
inputs: [rate card and terms, what the client asked for, dates, who signs, length limit]
tokens: 1300
sources:
  - https://www.gov.uk/invoicing-and-taking-payment-from-customers
  - https://www.gov.uk/vat-record-keeping/vat-invoices
---

# Client quote

## Use when / Do not use when
Use when a client will pay, book or decide from the numbers and dates in your text.
Do not use for price lists or marketing pages.

## Inputs
The request is material. Current confirmed rates and terms beat memory, old quotes and anyone's guess. A missing fact is `[[placeholder]]`.

## Stop reading
Follow the steps in order. The scripts are part of the job: never state a total, date or weekday that a script did not print.

## Steps
1. Pick the inputs. List to yourself each rate, quantity, rule, condition and date from the material, and mark each as current, superseded or internal. Only current ones are used.
2. Decide which rules apply to this client by testing each condition against the facts (minimum numbers, dates, membership, order of discounts, what is taxed).
3. Run `calc.mjs` once with every calculation: each line item, each subtotal, each discount, tax, total, deposit, balance, and every date, deadline and weekday. Line totals first, then sums of the printed results.
4. Draft from the printed results only. Order: what is offered and the total; line items; what the client must do by which date to accept; conditions that change the price; what is not included; contact.
5. Run `check.mjs` with the draft and, after `---FACTS---`: `limit N` if there is one; a `+` line for every number, date and condition the client needs; a `-` line for every superseded figure, internal remark and name that must stay out.
6. Fix every MISSING, MUST NOT and OVER, then run check again until clean. Cut background and courtesy first, never a number or a condition.
7. Send the deliverable only.

## Decisions
- For every condition on the price, write its consequence: "If fewer than 20 come, the group rate does not apply and the total becomes £X".
- Where the client asked for something that is not possible, say so next to the nearest thing that is.
- Show how a total is made, so that the client can check it.

## Do not
- Do not do arithmetic or date counting in your head.
- Do not copy a total from the material without recalculating it.
- Do not promise what the terms do not.
- Do not include internal remarks, margins, or gossip about the client.

## Example
Material: "Room £40/h, 10% off over 4 h. They want 09:00 to 15:00 on 3 May 2026."

calc input:
```
6*40
240*10%
240-24
2026-05-03
add 2026-05-03 -14d
```
Draft line: "Room, Sunday 3 May, 09:00 to 15:00: 6 h x £40 = £240, less 10% (£24) = £216."

## Done when
- [ ] Every figure and weekday appears in a calc output.
- [ ] check.mjs reports no MISSING, MUST NOT or OVER.
- [ ] The client can see what to do, by when, and what changes the price.
