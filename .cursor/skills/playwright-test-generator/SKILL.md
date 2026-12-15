---
name: playwright-test-generator
description: >-
  Generates Playwright TypeScript specs and companion JSON fixtures from a
  manual test case row (ID, POD, title, preconditions, test data, steps,
  expected result) in test_cases.xlsx. Use when asked to automate a lab test
  case, implement TC-001/TC-002, scaffold tests/, or convert spreadsheet
  steps into Playwright. Follows reference/sample.spec.ts and
  reference/sample.data.json — data-testid locators, externalized test data,
  one assertion per verifiable part of Expected Result. Never hardcodes test
  data in specs or uses locators without a real data-testid in public/.
---

# Playwright test generator

Turn one **test_cases.xlsx** row into a runnable Playwright test for this repo’s app under test.

## Before writing code

1. Read **reference/sample.spec.ts** and **reference/sample.data.json** for structure only (not the fictitious catalog field names).
2. Read the target row from **test_cases.xlsx** (all columns).
3. Collect allowed locators: search `public/` for `data-testid` values the steps need. **Do not** use a test id that is not present in HTML or dynamically rendered markup in `public/`. **Never** edit `server/` or `public/` to add test ids.
4. Respect `.cursor/rules/qe-lab-constraints.mdc` (read-only app, scenarios only from the sheet, fixtures for data).

## Outputs

| Artifact | Path |
|----------|------|
| Spec | `tests/<TestCaseId>-<short-slug>.spec.ts` — slug from title (lowercase, hyphenated, ~3–5 words) |
| Fixture | `tests/test-data/<TestCaseId>.json` |

Create `tests/test-data/` if missing.

## Fixture JSON shape

Mirror the reference layout (adapt keys to the real app, not the sample catalog):

```json
{
  "testCaseId": "TC-XXX",
  "path": "/relative-path-from-baseURL",
  "data": {},
  "expected": {}
}
```

- **testCaseId**: from the sheet `Test Case ID` column.
- **path**: starting URL path (and query string if the steps say so). `playwright.config.ts` sets `baseURL` to `http://localhost:3000`; use paths like `/` or `/rooms.html?propertyId=...`, not full URLs.
- **data**: every value parsed from the sheet **Test Data** column (destination, dates, guest fields, property/room ids, etc.). Use structured keys; split `Key=value` pairs from the cell into clear properties.
- **expected**: one property per **verifiable claim** you will assert in the spec (see assertions below). Values are the expected strings/state from **Expected Result**, not paraphrases.

No secrets, real guest PII, or production credentials — lab data from the sheet only.

## Spec conventions

```typescript
import { test, expect } from '@playwright/test';
import fixture from './test-data/TC-XXX.json';

test('TC-XXX — <title from sheet>', async ({ page }) => {
  await page.goto(fixture.path);
  // steps using fixture.data.* only
  // assertions using fixture.expected.* only
});
```

### Locators

- **Default**: `page.getByTestId('…')` or `locator.getByTestId('…')` matching an existing `data-testid` in `public/`.
- **Forbidden**: inventing test ids; relying on visible button/link text when a test id exists (labels change between app modes).
- **Dynamic ids** (e.g. `select-room-RM-101`): only use ids that appear in `public/` source for that pattern.

### Test data

- **All** inputs filled or selected in the test must come from `fixture.data` — no string, number, or date literals in the spec for test payloads.
- Navigation targets and query params belong in `fixture.path` or `fixture.data` as appropriate, not inline in `goto()` unless the path is entirely defined in the fixture.

### Steps

- Implement the sheet **Steps** in order, one numbered step per logical Playwright action (fill, select, click, navigate).
- **Preconditions** (app running, seeded data): assume baseline mode and local server per lab README unless the row implies a direct deep link; encode deep links in `fixture.path`.

### Assertions (Expected Result)

- Treat the **Expected Result** column as the source of truth for checks.
- Split it into **separate verifiable claims** (e.g. property name visible, rate visible, reservation number shown). Write **one `expect` per claim**.
- Each `expect` must compare against **`fixture.expected.<key>`** — no expected-value literals copied from the sheet in the spec.
- Name `expected` keys so a reviewer can trace claim ↔ assertion (e.g. `propertyName`, `nightlyRateVisible`, `reservationNumber`).

## Workflow checklist

```
- [ ] Row read from test_cases.xlsx
- [ ] data-testids confirmed in public/
- [ ] tests/test-data/<ID>.json with data + expected
- [ ] tests/<ID>-<slug>.spec.ts imports fixture only
- [ ] One expect per Expected Result claim; no inline test data
- [ ] No changes under server/ or public/
```

## When not to use

- Ad-hoc Playwright scripts with no test_cases.xlsx row.
- Changing application code or inventing scenarios not in **test_cases.xlsx**.
- Copying reference/sample’s fictitious catalog test ids (`keyword-input`, etc.) into real app tests.