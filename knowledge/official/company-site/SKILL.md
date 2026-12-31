---
id: official/company-site
name: company-site
description: Builds the website of a company or organization so a stranger can tell in seconds what it does, check that it is real, and reach it. Use for corporate, institutional, clinic, bank or agency sites.
branch: official
outputs: [company website, home page, contacts page, website of, site footer]
inputs: [company name, what it does and for whom, legal name and address, contacts, proof it can show, languages]
tokens: 1878
sources:
  - https://www.nngroup.com/articles/homepage-design-principles/
  - https://www.nngroup.com/articles/about-us-information-on-websites/
  - https://credibility.stanford.edu/guidelines
  - https://web.dev/articles/defining-core-web-vitals-thresholds
  - https://www.w3.org/TR/WCAG22/
---

# Company website

## Use when / Do not use when
Use for a site whose job is to inform and be trusted.
Do not use for a single page that pushes one action (signup, purchase): use `commercial/landing-page`.

## Inputs
Needed: name, one sentence on what the company does and for whom, legal name, address, phone or email, and any proof (clients, licenses, certificates, years). If a fact is missing, put a visible placeholder like `[[legal address]]` and list all placeholders at the end. Never invent a fact. Assume one language (the user's content language) and no login area.

## Stop reading
Steps 1 to 4 are enough to start building. Read Done when before you report.

## Steps
1. Make 4 pages: Home, About, Services (or Products), Contacts. Add Privacy if the site collects anything (a form, analytics, cookies).
2. Header on every page: logo at top left linking home, then at most 6 navigation items with plain names ("Services", "Prices", "Contacts"). Put a "Home" link too.
3. Home, in this order:
   1. A heading that says what the company does, for whom and where: "Dental clinic for adults and children in Tartu". Not a slogan.
   2. One or two sentences and one primary button with a specific label ("Book a visit", "Request a quote"). Both visible without scrolling: people spend about 57% of viewing time on the first screen and 74% on the first two.
   3. 3 to 6 services, each with a real name, one line and a link. Show samples, not categories like "Solutions".
   4. Proof: client names, license numbers, years, a real quote with name and company.
   5. Latest news or "updated on" date, only if someone will keep it current.
4. About: a 1 to 2 paragraph summary first, then history, team with real names and roles, licenses. Jargon-free.
5. Contacts: street address, phone as `<a href="tel:+372...">`, email as `mailto:`, opening hours, map link. A physical address is the simplest sign of a real organization.
6. Footer on every page: legal name, registration number, address, phone, email, links to About, Contacts, Privacy, and the current year.
7. Build with semantic HTML: one `h1` per page, `header`, `nav`, `main`, `footer`; `lang` on `html`; `alt` on every image; a form label on every field.
8. Visual rules: body text at least 16px; contrast at least 4.5:1 for normal text; targets at least 24 by 24 CSS px; one accent color for actions; works at 360px width without horizontal scroll.
9. Speed: LCP at most 2.5 s, INP at most 200 ms, CLS at most 0.1 (75th percentile of real visits). Set `width` and `height` on images; do not lazy-load the first image.

## Decisions
- If there is no proof yet, leave the section out. An empty or invented one destroys trust.
- If the company sells to other businesses, the primary button asks for a quote or call; to consumers, book or buy.
- If the organization is regulated (bank, clinic, school), license numbers and the supervising body go in the footer.
- If there are two languages, give each its own URL (`/en/`, `/et/`) and a switcher that names the language in itself ("Eesti", "English").
- If the user asks for animation, keep it under 300 ms and off when `prefers-reduced-motion` is set.

## Do not
- Do not open with "We are a dynamic team delivering innovative solutions". The visitor still does not know what you do.
- Do not use stock photos of strangers as "our team". Visitors spot them and trust drops.
- Do not use carousels, autoplay video, splash screens or popups on arrival. They delay the answer the visitor came for.
- Do not label links "Learn more" or "Click here". Name the destination.
- Do not hide contacts behind a form only.
- Do not invent reviews, client logos, numbers or certificates. That is fraud in the client's name.

## Example
```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Tamme Dental: dental clinic in Tartu</title>
</head>
<body>
  <header><a href="/">Tamme Dental</a>
    <nav><a href="/">Home</a> <a href="/services">Services and prices</a> <a href="/about">About</a> <a href="/contacts">Contacts</a></nav>
  </header>
  <main>
    <h1>Dental clinic for adults and children in Tartu</h1>
    <p>Check-ups, fillings and emergency care. New patients are seen within a week.</p>
    <a href="/book">Book a visit</a>
    <h2>Services</h2>
    <ul>
      <li><a href="/services#checkup">Check-up and cleaning</a>: 45 minutes, from [[price]]</li>
      <li><a href="/services#emergency">Emergency visit</a>: same day on weekdays</li>
    </ul>
    <h2>Licensed and local</h2>
    <p>Activity license [[number]]. Treating patients in Tartu since [[year]].</p>
  </main>
  <footer>[[Legal name]] · reg. [[number]] · [[street]], Tartu ·
    <a href="tel:[[phone]]">[[phone]]</a> · <a href="/privacy">Privacy</a> · © 2026</footer>
</body>
</html>
```
Note "New patients are seen within a week" is a claim: keep it only if the client said it.

## Done when
- [ ] The first screen at 1366x768 and 360x640 shows what the company does, for whom, and the primary button.
- [ ] Address, phone or email and legal name are on every page.
- [ ] Every fact came from the user or is a listed `[[placeholder]]`.
- [ ] No horizontal scroll at 360px; keyboard Tab reaches every link and field with a visible focus.
- [ ] Lighthouse accessibility score 90 or higher, or each failure explained (heuristic threshold).
- [ ] All navigation links resolve.
