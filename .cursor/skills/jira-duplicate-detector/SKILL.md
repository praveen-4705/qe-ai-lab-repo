---
name: jira-duplicate-detector
description: >-
  Checks Jira for duplicate Bugs before filing a test failure. Use when a
  Playwright or manual test case has failed and the user wants a duplicate
  verdict from test case ID, POD, title, and failure evidence (HTTP status,
  error text, failed step). Returns confirmed duplicate, possible duplicates,
  or no match — never creates, comments on, or closes issues.
---

# Jira duplicate detector

Read-only duplicate check for **failed test cases**. Output is a verdict for the user to act on; do not mutate Jira.

## Inputs

Collect before searching:

| Field | Source |
|-------|--------|
| Test case ID | e.g. `TC-002` |
| POD | From `test_cases.xlsx` (team/component slice) |
| Title | Test case title |
| Failure evidence | HTTP status, error text, the step that failed |

If any required input is missing, ask once; do not search with guesses.

## Defaults (QE lab)

| Setting | Default | Override |
|---------|---------|----------|
| `JIRA_PROJECT_KEY` | `SAM1` | User or repo rule |
| `STALE_CLOSED_DAYS` | `90` | User request (“use 30-day window”) |
| `maxResults` | `12` | Must stay **10–15** inclusive |

Resolve `cloudId` once via `getAccessibleAtlassianResources` and reuse.

## Hard constraints

1. **Never fetch the full project issue list** — every Jira MCP search is **exactly one** scoped JQL query with `maxResults` between **10 and 15**.
2. **Never** call `createJiraIssue`, `addOrEditJiraIssueComment`, `transitionJiraIssue`, `editJiraIssue`, or any write/destructive Atlassian operation for this workflow.
3. JQL **always** includes: `project`, `issuetype = Bug`, the status/window filter below, and a POD label/component filter.
4. Search uses **3–5 extracted keywords** — never the raw error message or full stack trace.
5. Report **exact JQL**, **issue count returned**, and **verdict rationale** every time.

## Step 1 — Extract keywords

Build **3–5** short tokens (single words or tight phrases). Mix sources:

- **Title**: drop filler (`verify`, `should`, `the`, `a`, `test`, `case`, IDs).
- **POD**: include the POD string if it is not already covered.
- **Failure evidence**:
  - HTTP status as literal token (e.g. `500`, `404`).
  - Error **type** or stable phrase (e.g. `timeout`, `Internal Server Error`) — not timestamps, URLs with query strings, guest emails, or Playwright locator strings.
  - Failed **step** noun/verb (e.g. `booking`, `confirm`, `search`, `submit`).

**Do not** pass through: full `expect(...)` lines, JSON bodies, stack frames, or test case ID unless it appears in Jira summaries.

Example for booking failure:

- Title: “Confirm booking for seeded room” → `confirm`, `booking`, `seeded`, `room`
- Evidence: HTTP `500`, step “Click Confirm booking” → `500`, `confirm`
- Dedupe to five: `500`, `booking`, `confirm`, `seeded`, `room`

## Step 2 — Build one JQL query

Normalize POD for Jira: lowercase, spaces → hyphens if your site uses hyphenated labels (keep as given if user specifies).

**Status window** (configurable via `STALE_CLOSED_DAYS`):

```text
(status NOT IN (Closed, "Won't Fix") OR updated >= -{STALE_CLOSED_DAYS}d)
```

Adjust status names if the site uses `Done` / `Won't Do` — use names that exist on the project; keep the same intent (drop ancient closed/won’t-fix only).

**POD scope** (at least one must match how SAM1 bugs are tagged):

```text
(labels = "{pod}" OR component = "{pod}")
```

If POD maps only to labels or only to components in your process, keep the same clause shape; do not drop the POD filter.

**Keyword clause** — OR together, each quoted for `~`:

```text
(summary ~ "kw1" OR text ~ "kw1" OR summary ~ "kw2" OR text ~ "kw2" ...)
```

**Full template** (single query):

```text
project = {JIRA_PROJECT_KEY}
AND issuetype = Bug
AND (status NOT IN (Closed, "Won't Fix") OR updated >= -{STALE_CLOSED_DAYS}d)
AND (labels = "{pod}" OR component = "{pod}")
AND ( {keyword OR clauses} )
ORDER BY updated DESC
```

## Step 3 — Run search

```text
searchJiraIssuesUsingJql(
  cloudId,
  jql = "<exact string from step 2>",
  fields = ["summary", "status", "labels", "components", "updated", "resolution"],
  maxResults = <10-15>
)
```

- **One call only.** Do not paginate, broaden to `project = X` alone, or run alternate JQL if results are empty.
- If the tool errors on JQL, fix syntax once and retry **the same logical query** (still one successful search for the verdict).

## Step 4 — Score candidates

For each returned issue, note:

- **POD match**: issue label or component equals POD (case-insensitive).
- **Evidence match**: at least one extracted keyword appears in **summary** or **description** in a way that reflects the same failure (status code, same feature area, same error class) — not incidental word overlap in unrelated text.

Apply verdict rules:

| Verdict | When |
|---------|------|
| **Confirmed duplicate** | One issue has **both** POD match **and** evidence match for the same failure theme. |
| **Possible duplicate** | Issues with **only** POD match, **only** keyword overlap without POD, or **partial** overlap — list up to **5** keys with one-line why. Never promote to confirmed on POD/label alone. |
| **No duplicate found** | Zero issues returned, or no issue meets even “possible” bar. |

If multiple issues qualify as confirmed, pick the **most recently updated** with the strongest evidence overlap; mention runners-up under possible if within one POD.

## Step 5 — Report (required format)

Always use this structure:

```markdown
## Jira duplicate verdict

**Test case:** {id} — {title}  
**POD:** {pod}

### Search
- **JQL:** `{exact JQL}`
- **maxResults:** {n}
- **Issues returned:** {count}
- **Keywords used:** {kw1, kw2, ...}

### Verdict: {Confirmed duplicate | Possible duplicates | No duplicate found}

{Body — see below}

### Rationale
{Why the verdict follows from POD match, keyword overlap, and result set — cite issue keys.}
```

**Confirmed duplicate body:**

```markdown
**Duplicate of:** [SAM1-123](https://…/browse/SAM1-123) — {summary} ({status})
```

**Possible duplicates body:**

```markdown
Review manually:
1. [SAM1-…](…) — {summary}: {one-line match note}
2. …
```

**No duplicate body:**

```markdown
No Bug in scope matched POD + failure keywords. Safe to draft a new issue (this skill does not create it).
```

End with: **No Jira changes were made.**

## Never

- Create, comment on, transition, or close a Jira issue.
- Fetch the full project backlog or run multiple JQL searches per invocation.
- Search on the raw error message or dump full Playwright output into JQL.
- Auto-file or auto-link issues based on the verdict.

## Quick reference

| Verdict | User action (outside this skill) |
|---------|----------------------------------|
| Confirmed duplicate | Comment on or link work to the listed key |
| Possible duplicates | Open listed keys and decide |
| No duplicate found | Draft a new Bug (with user approval per lab rules) |