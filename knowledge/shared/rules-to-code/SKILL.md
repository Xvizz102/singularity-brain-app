---
id: shared/rules-to-code
name: rules-to-code
description: Writes a JavaScript module that implements business rules for pricing, fees, discounts, refunds, dates, time limits, eligibility or allocation from an informal description with exceptions. Use when code must follow a client's rules exactly.
branch: shared
outputs: [javascript module, es module, javascript function, code block, export a function]
inputs: [export names and argument shapes, every rule and exception, rounding and units, date and time conventions, error behaviour, examples]
tokens: 1700
sources:
  - https://www.rfc-editor.org/rfc/rfc3339
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date
  - https://docs.python.org/3/tutorial/floatingpoint.html
---

# Business rules to code

## Use when / Do not use when
Use when the answer is a module whose results a client will check against written rules.
Do not use for UI work or for fixing an existing codebase.

## Inputs
Export names, argument and result shapes and error behaviour exactly as written. Every sentence of the description is either a rule, an example or background. Read all of it twice: exceptions often sit far from the rule they change.

## Stop reading
Steps are enough to write. Run Done when before you answer.

## Steps
1. In your reasoning, number every rule and exception, one line each, in your own words. Split "and", "unless", "except", "only if", "at most", "from", "up to" into separate lines.
2. Fix the order of operations. Which discount first, when the cap applies, when to round. If two rules touch the same value, write which wins and why the text says so.
3. For every boundary write the exact comparison and test the boundary value itself: "over 50" is `> 50`, "from 50" and "50 or more" are `>= 50`, "within 14 days" includes day 14, "before 18:00" excludes 18:00.
4. Money: convert to integer minor units (pence, cents) at input, compute in integers, round only where the rules say, convert back at output. For a percentage use `Math.round(cents * pct / 100)` unless another rounding is stated. When splitting an amount into parts, give the remainder to specific parts so the sum is exact.
5. Dates: never use local time. Parse "YYYY-MM-DD" as `Date.UTC(y, m - 1, d)` and count days as `(b - a) / 86400000`. Weekday is `getUTCDay()` (0 is Sunday). Adding a month: clamp to the last day of the target month (31 January + 1 month is 28 or 29 February). When the text skips weekends or holidays, step one day at a time in a loop.
6. Wall-clock time: compare minutes since midnight as integers. A window that crosses midnight is `t >= start || t < end`.
7. Inputs: handle empty lists, zero, missing optional fields and unsorted input. Do not change the caller's arrays or objects: copy before sorting. Throw exactly when the description says to, with the stated type.
8. Ties: when choosing or ordering, apply every tie-break given, then keep input order.
9. Write small functions, one per rule group, and export exactly the requested names.
10. Trace before answering: run each example from the description by hand through your code, then three cases of your own: a value exactly on each boundary, two exceptions at once, and an empty or zero input. Fix the code where the trace and the rules disagree.

## Decisions
- Where the text is silent, take the reading a paying customer would call fair and say it in one code comment.
- Where two sentences conflict, the more specific one (names a case, a date, a group) beats the general one.
- No classes, configuration or options the client did not ask for.

## Do not
- Do not use floating-point money comparisons or `toFixed` for arithmetic.
- Do not use `new Date("2026-03-01")` with `getDate()`, or `new Date(y, m, d)`: both shift with time zones.
- Do not `sort()` numbers without a comparator or sort the caller's array in place.
- Do not include examples, tests or prose outside the single code block.
- Do not use `require`, `module.exports` or external packages.

## Example
Rule: "10% off orders over £50, then £3.50 delivery, free for members."
```js
export function total({ items, member = false }) {
  let cents = items.reduce((sum, i) => sum + Math.round(i.price * 100) * i.qty, 0);
  if (cents > 5000) cents -= Math.round(cents * 10 / 100); // over 50, not from 50
  if (!member && items.length) cents += 350; // discount before delivery
  return cents / 100;
}
```

## Done when
Check silently, fix, then send only the code block.
- [ ] Every numbered rule and exception has a line of code that implements it.
- [ ] Each boundary value was traced and lands on the side the words say.
- [ ] Money is integer minor units; dates are UTC.
- [ ] Export names, result keys and thrown errors match the description letter for letter.
- [ ] Empty, zero and unsorted inputs behave; caller data is unchanged.
