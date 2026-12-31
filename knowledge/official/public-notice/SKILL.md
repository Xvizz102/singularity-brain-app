---
id: official/public-notice
name: public-notice
description: Writes an official notice to customers, residents, members, parents or staff about something that affects them, such as a disruption, data incident, product recall, price or policy change, fee, closure or deadline. Use when an organisation must tell people what happened or what changes and what they must do.
branch: official
outputs: [notice, recall email, email to all members, letter to residents, letter to customers, letter to patients, leaflet, text message to customers, email we send, recall, announcement]
inputs: [who sends it, who receives it, what happened or changes, dates and times, who is affected, what the reader must do, contacts, legal or contract terms that apply]
tokens: 1900
sources:
  - https://www.plainlanguage.gov/guidelines/
  - https://www.gov.uk/guidance/content-design/writing-for-gov-uk
  - https://www.cpsc.gov/Business--Manufacturing/Recall-Guidance
  - https://ico.org.uk/for-organisations/report-a-breach/personal-data-breach/personal-data-breaches-a-guide/
---

# Official notice to the public

## Use when / Do not use when
Use when an organisation tells people about something that changes what they can do, pay, use or risk.
Do not use for marketing announcements or internal project updates.

## Inputs
Take every fact from the request. Before writing, list for yourself: every date, time, amount, place, product code, group of people, exception, option, consequence and contact in the request. Every item on that list must appear in the notice unless it is clearly internal (blame, costs to the organisation, what staff said privately). A fact you need but do not have becomes `[[placeholder]]`; never guess it.

## Stop reading
Steps are enough to write. Run Done when before you send.

## Steps
1. Sort readers into groups that must act differently (affected or not, has the faulty item or not, pays monthly or yearly). Each group must be able to find its own answer.
2. Title: say the thing and who it affects, with the date. "Water off on Oak Street, Tuesday 4 May, 9:00 to 15:00". Not "Important information".
3. First three lines answer: what happens, to whom, when, and the one action with its deadline. A reader who stops here must still be safe.
4. If there is a risk to health, money or data, the second sentence is the instruction that removes the risk ("Stop using it now"), before any explanation or apology.
5. "Am I affected?": give the test the reader can run at home: model and batch and where to find them, postcode, account type, dates of purchase.
6. "What you need to do": numbered, one action per line, each with where, how and by when. Add what to do if they cannot: no internet, no receipt, away, needs help, missed the deadline.
7. Say what does NOT change or is not affected. This stops most phone calls.
8. Work out the arithmetic for the reader: new price and the difference, the last day to cancel, the date the first new charge lands.
9. State their rights and options that the request mentions: refund, cancel, object, complain, appeal. Name the consequence of doing nothing.
10. Why it happened: one or two plain sentences, only confirmed facts. Say what is still unknown and when the next update comes.
11. Contact: every channel given, with hours. Say what the organisation will never ask for if scams are likely (passwords, card numbers, payment by link).
12. Sign with a real role and organisation and the date of the notice.

## Decisions
- One apology at most, after the instruction, and only if the organisation caused the harm.
- Bad news comes first and plain: "The price rises from £10 to £12", never "we are updating our pricing".
- Text message or push: title, action, deadline, link, under 300 characters.
- Length: as short as the facts allow, usually 150 to 350 words. Use headings once there are more than two things to find.

## Do not
- Do not write "we take your security very seriously", "we are excited", "please be advised", "any inconvenience caused".
- Do not say "soon", "shortly", "some customers", "may be affected" when you have the date, the number or the test.
- Do not promise what the request does not promise: compensation, timelines, that no harm occurred.
- Do not bury the deadline or the consequence in the last paragraph.
- Do not use passive voice to hide who did it.
- Do not add notes to the client, options or commentary around the notice.

## Example
Weak: "Dear customer, we are committed to service excellence. Essential works will shortly be carried out which may affect your supply."

Strong:

> **No water on Oak Street on Tuesday 4 May, 9:00 to 15:00**
> Fill a kettle and a few bottles on Monday evening. We are replacing a burst-prone pipe.
> **Affected:** numbers 1 to 40 Oak Street. Numbers 41 and up keep their supply.
> **What to do**
> 1. Do not run washing machines or dishwashers between 9:00 and 15:00.
> 2. If anyone at home needs water for medical reasons, call 0100 000 000 by Friday 30 April and we will deliver bottles.
> Water may look cloudy afterwards. Run the cold tap for 5 minutes; it is safe to drink.
> Questions: 0100 000 000, Monday to Friday 8:00 to 18:00.
> Northside Water, Customer Services, 26 April

## Done when
Check silently, fix, then send only the notice.
- [ ] A reader learns what, who, when and what to do from the first three lines.
- [ ] Every date, amount, code, exception and contact from the request is in the notice.
- [ ] Each group of readers can tell whether this is about them and what they must do.
- [ ] Every action has a how and a deadline, and there is a route for people who cannot do it.
- [ ] What is not affected, and what happens if they do nothing, are stated.
- [ ] No invented fact or promise; unknowns are `[[placeholders]]` or named as unknown.
- [ ] No filler phrase, no hidden bad news, no comment outside the notice.
