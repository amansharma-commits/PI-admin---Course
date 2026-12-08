# Project Inclusion (PI Admin) — Admin Reports

Enterprise admin reports for Project Inclusion. Built with
**React 19 + TypeScript + Vite**, routed with **react-router-dom v7**, icons by
**lucide-react**, styling with plain CSS design tokens (no CSS framework).

Screens in this build:

- **Screening Master Advance Report** (`/tools/screening-master-advance-report`)
  — filter form + report download flow.
- **Plan Execution Report** (`/tools/plan-execution-report`) — teacher-wise
  intervention plan execution: KPI cards, searchable/paginated table, and a
  non-modal detail panel per teacher with plan figures and an expandable
  student list.
- **Student Screening** (`/tools/student-screening`) and **Intervention Plan
  Executed** (`/tools/intervention-plan-executed`) — navigation entries with
  **empty placeholder screens** (page header + a quiet "Nothing here yet"
  panel), ready to be filled in when those modules are specified.
- **LMS → Course Management** (`/lms/course-management`) — dynamic course
  builder: courses, modules, chapters, content, assessments, progression rules,
  certificates, access and a learner preview. See
  [LMS — Course Management module](#lms--course-management-module).

## Run

Requires **Node.js 20.19+** (or 22.12+) and npm.

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run lint       # eslint
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + production build (dist/)
npm run preview    # serve the production build
```

### Running it on another PC

The app has **only four runtime dependencies** (`react`, `react-dom`,
`react-router-dom`, `lucide-react`) — the Excel export is generated in-app by
`src/services/xlsx.ts`, so there is no spreadsheet package to install. Two ways
to move it:

1. **Copy the project folder** — if the target PC has registry access run
   `npm install` there, then `npm run dev`. On an offline PC, copy the folder
   **including `node_modules`** and just run `npm run dev` (no install step).
   A missing/incomplete `node_modules` is the usual cause of "it does not start
   on the other machine" — delete it and reinstall, or re-copy it whole.
2. **Share the running server over the LAN** — on the PC that has it working:

   ```bash
   npm run dev:host      # dev server on all interfaces
   npm run preview:host  # production build (run npm run build first)
   ```

   Vite then prints both a *Local* and a *Network* URL; open the **Network** one
   (`http://<this-pc-ip>:5173`) from the other PC. Allow Node.js through the
   Windows Firewall prompt (Private networks) the first time.

Do not open `dist/index.html` straight from disk — ES modules need an http
server, so serve the build (`npm run preview`) or copy `dist/` to any static
host.

## API configuration

The app talks to a real backend only when `VITE_API_BASE_URL` is set
(copy `.env.example` → `.env`). Without it, **development builds** fall back to
clearly labelled mock fixtures (`src/services/mock/`) so the screen is fully
usable before the backend exists. Production builds refuse mock data unless
`VITE_USE_MOCK=1` is set explicitly (demo builds only).

| Variable | Meaning |
| --- | --- |
| `VITE_API_BASE_URL` | Backend origin. Empty = dev mock data. |
| `VITE_REPORT_ENDPOINT` | Report download endpoint (required with base URL). |
| `VITE_LOOKUPS_ENDPOINT` | Single lookups endpoint (required with base URL). |
| `VITE_EXEC_REPORT_ENDPOINT` | Plan execution report endpoint (see contract below). |
| `VITE_EXEC_STUDENTS_ENDPOINT` | Per-teacher student list for the detail panel (see contract below). |
| `VITE_USE_MOCK` | `1` forces mock services (demo only). |

### Expected backend contract

**Report download** — `POST {VITE_REPORT_ENDPOINT}`

```json
{
  "reportType": "screening",
  "filters": {
    "teacherUserId": "TCH-10024",
    "mobileNumber": "9876543210",
    "dateFrom": "2026-01-01",
    "dateTo": "2026-01-31",
    "stateId": "st-mp",
    "districtId": "di-bhopal",
    "blockId": "bl-bhopal",
    "schoolId": "sc-mp-101",
    "screeningCategoryId": "cat-development",
    "domainId": "dom-cognitive",
    "subDomainId": "sub-memory"
  }
}
```

- Only non-empty filters are sent.
- Response: any file stream. `Content-Disposition` filename is preserved when
  present; JSON error bodies (even with HTTP 200) are surfaced as messages.

**Lookups** — `GET {VITE_LOOKUPS_ENDPOINT}?type=<entity>&parent=<id>`

- `type`: `states | districts | blocks | schools | categories | domains | sub-domains`
- `parent`: parent id (districts need a state id, etc.); omitted for roots
- Response: `[{ "id": "...", "name": "..." }]`
- 401/403 is treated as an expired session.

**Plan execution report** — `GET {VITE_EXEC_REPORT_ENDPOINT}`

- Query params (omit for all): `stateId`, `districtId`, `blockId`, `schoolId`,
  `q` (free-text teacher search).
- Response: `{ "teachers": [TeacherPlanExecution], "summary"?: ExecutionSummary }`
  — `summary` is optional; when omitted the UI derives the KPIs/charts from the
  returned rows via `buildExecutionSummary`.
- `TeacherPlanExecution` shape is in `src/types/executionReport.ts`.

**Teacher students (detail panel)** — `GET {VITE_EXEC_STUDENTS_ENDPOINT}`

- Query param: `piId` (required) — fetched lazily the first time a teacher's
  drawer opens, and cached per drawer session.
- Response: `{ "students": [StudentPlanDetail] }` with `studentId`,
  `studentName`, `className`, `plansAssigned`, `plansExecuted`,
  `executionStatus`, `lastExecutionDate` and `domains`
  (`[{ domainId, domainName, subDomains: [{ subDomainId, subDomainName,
  observations: [{ observationId, description, executionStatus:
  "executed" | "not_started" (only), achievedLevel: "L1" | "L2" | "L3" | null,
  lastMarkedDate: string | null, interventionPlanId: string | null,
  interventionPlanDescription: string | null }] }] }]`;
  shapes are in `src/types/executionReport.ts`). **Invariant: `executed`
  observations must carry an `achievedLevel`** — the UI shows "—" only for
  "Not Started" rows (nothing executed → nothing achieved).`plansExecuted`
  must equal the count of executed observations, and the teacher's reported
  figures must equal the sums of their students (see the drawer section
  below). The affected-domain count is
  the number of distinct `domains` entries (each carries >= 1 observation).

## Structure

```
src/
├── layout/            Application shell: Sidebar (accordion, collapse, drawer),
│                      TopHeader (module label, profile popover), navigation config
├── components/
│   ├── ui/            Button, FieldShell, TextField, SelectField (ARIA combobox),
│   │                  DateRangeField, Toast system
│   └── report/        ReportTypeSelector, ReportFilterForm, ReportDownloadButton
│   └── execution/     KpiCard, ExecutionStatusDonut (SVG), TeacherSummaryPanel,
│                      PlanStatusPanel, TeacherExecutionTable, TeacherDetailDrawer,
│                      ExecutionReportFilters
├── pages/             ScreeningMasterAdvanceReportPage, PlanExecutionReportPage,
│                      NotFoundPage
├── hooks/             useDependentOptions (cascading lookups, abort/stale-safe)
├── services/          config, http, reportLookupService, screeningReportService,
│                      executionReportService
│   └── mock/          development-only fixtures (isolated, clearly labelled)
├── validation/        reportFilters (teacher id, mobile, date range rules)
├── styles/            tokens, base, layout, sidebar, topbar, form, report,
│                      execution, toast
└── types/             report domain types, executionReport types
```

## Behaviour notes

- **Report Type** lives only in the highlighted selector (never duplicated in
  the filter grid). Required; validated on download.
- **Cascades**: State → District → Block → School; Domain → Sub-Domain. Changing
  a parent clears stale child values and reloads child options (in-flight
  requests are aborted).
- **Clear All** resets every filter (values, dependents, dates, validation
  errors) but keeps the selected report type; it does not navigate or reload.
- **Download** validates first, shows a loading state, blocks duplicate
  submissions, saves the file with the server-provided filename when available,
  and reports success/failure via toast notifications.
- **Accessibility**: labelled controls, `aria-describedby` error wiring, ARIA
  combobox keyboard support (arrows/home/end/enter/escape), skip link, visible
  focus styles, drawer Escape/backdrop close, `aria-disabled` for menu items
  without a screen in this build.

### Plan Execution Report

- **Row hover hint**: hovering a teacher row shows a custom light tooltip
  ("Click to view details") — white card, soft shadow and a caret pointing at
  the cursor. It is a real element rather than the native `title` attribute,
  so it can be styled; it renders fixed-positioned to escape the table's
  horizontal-scroll clipping, follows the cursor (flipping above it near the
  viewport bottom), and hides on click, scroll and resize.
  The row click (and the Action **View** button) still open the detail panel.
- **Search applies filters**: the State/District/Block/School dropdowns hold
  their values as *pending* until the **Search** button is pressed (or Enter within the filter form). The report, KPIs, charts and table
  only re-fetch on Search, so browsing dropdowns never triggers a request.
- **Dependent clearing** still happens in the pending form: changing a parent
  clears stale child values immediately, but the fetched report keeps showing
  the last searched result until Search is pressed again.
- **Table search box** is independent of Search and stays live: typing filters
  the currently loaded rows by name, PI-ID, school, email or mobile (300 ms
  debounce), without a round-trip.
- **Export to Excel**: each table header carries an **Export to Excel** button
  next to its search box (the same `.exec-export-btn` control on both tabs). It
  downloads a real `.xlsx` **workbook that mirrors the screen's drill-down** —
  the table you exported *plus the level below it*, using only data the page
  already holds (no extra request, so the file cannot differ from the screen).
  The row set is **every row matching the active filters and the table's search,
  not just the visible page**.
  - **User-wise** → `User-wise` (one row per user: Name · Role · PI ID · Mobile ·
    Email · School · Block · District · State · Students Covered · Plans Assigned
    · Plans Executed) + `Students` (one row per student under each user — the
    student list of the detail panel: User · PI ID · Role · Student · Student ID
    · Class · **Plan Shared · Plans Executed · Progress Achieved (%)** · Last
    Execution Date · Identified Domains) + `Observations` (every observation of
    those students).
  - **Student-wise** → `Student-wise` (one row per student: Student · Student ID
    · Class · Assigned User · Assigned User PI ID · Role · School · Block ·
    District · State · Observations · Plans Executed · Progress Achieved (%) ·
    Last Execution Date) + `Observations` (one row per observation: User · PI ID
    · Student · Student ID · Class · **Domain · Sub-domain · Observation ·
    Intervention Plan · Execution Status · Achieved Level · Marked Date** — the
    drawer's observation tables).
  - The header row of every sheet is bold, tinted and **frozen**; the two long
    observation columns wrap. Figures are numbers so Excel can sum them, and
    missing values keep the table's `—`. Files are named
    `PI-Plan-Execution-User-wise-<date>.xlsx` / `…-Student-wise-<date>.xlsx`.
  - The writer lives in this repo (`src/services/xlsx.ts` — a small OOXML/ZIP
    writer using the browser's own `CompressionStream`), so the export adds **no
    npm dependency** and the project keeps running on machines that only have the
    original packages. While the file is generated the button reads
    *Exporting…*; a failure is reported in a red note above the table instead of
    failing silently.
- **Detail panel**: clicking a row (or its View button) opens a right-hand
  detail panel. It is deliberately **non-modal** — there is no dimming
  overlay, so the report behind stays fully readable and clickable: clicking
  another row switches the panel in place, and the table keeps its filters,
  search and pagination. The panel header carries the teacher name, user type
  and the **PI-ID badge on the same line** (name → role tag → PI ID, the same
  order the student drawer uses), then a second line with the
  school name and the plain region breadcrumbs (block, district, state —
  hover a value to see which is which) and the last-execution-date badge on the
  right — a small boxed chip with a calendar icon, the **Last Execution Date**
  label and the date on its own line, **identical in both drawers** (same classes,
  same box, same label); below it a full-width grey strip holding a row of white
  **stat tiles**
  — each with a tinted icon chip, a large tabular figure and a caption
  (Students Covered · Total Plan Shared · Total Plans Executed). The student
  drawer uses the identical tile UI with four tiles (Observations · Plans
  Executed · **Progress Achieved** — the student's achieved-progress percentage,
  not an execution rate; it carries a thin bar sized from the same percentage ·
  Identified Domains); the tiles follow the drawer's own width —
  4-up (3-up in the teacher drawer), 2-up below 620px, 1-up below 340px. Below
  it is the student list
  (accordion; all students collapsed by default, and expanding one student
  auto-collapses the previous one — Expand All / Collapse All still available). Each student header is a compact two-line row — avatar, name and
  student ID on the left, an inline "2 of 2 Plans Executed" stat
  (bold executed figure, muted "of N" denominator = plan shared, counted from
  the same observation records — the den value always equals
  the total rows the table below can show)
  on the right; expanding a student shows the flattened
  observation table (#, Domain as sub-domain + domain, Intervention Plan
  clamped to two lines with a View more/less toggle, Executed/Not Started
  badge, Achieved Level pill or empty); every observation row is shown — the
  executed rows also carry the marking date under the level pill; the table
  length always equals the student's Plan Shared figure. Students are fetched
  lazily on first open (single request per teacher). The teacher tiles above the
  student list are the **sum of the students' figures** (39/27 in the
  screenshot case), not independent counters — in the real backend this holds
  wherever plans are per-observation. Escape or the close
  button close the panel and focus returns to the row that opened it.
- **Responsive**: 4-column grid ≥1440px, 3-column ≥1024px, 2-column ≥768px,
  single column below; sidebar becomes an off-canvas drawer below 1024px;
  verified down to a 320px viewport with no horizontal overflow.

- **Student-wise tab**: the student list is a table (student · teacher · school ·
  plan figures · progress bar) whose numeric columns use a slightly larger
  tabular-figure style than the body text, matching the User-wise table. Opening
  a student shows the **Observations** section — a header
  ("Observations", "N total") with an **Expand All / Collapse All** control, then
  one **domain card** per identified domain. Every domain is **collapsed by
  default** when the drawer opens (the state is not remembered), so the panel
  starts as a short scannable list of domains and only the cards you open render
  a table; the control reads "Expand All" until every domain is open. Each head is
  a **white** card head carrying a
  tinted icon chip, the domain name, a tinted count pill, "N observations" and a
  collapse chevron — the domain kind is carried by the chips, so the head itself
  stays neutral and white, tinting only to `#F8FAFC` on hover and `#F1F5F9` while
  open, with a hairline rule above the table. Inside it is
  **one observation table for the whole domain** — every sub-domain's rows in a
  single list, numbered 1..N and never capped — rather than a table per
  sub-domain. The sub-domain is not a separate section: each row carries a small
  grey badge naming its sub-domain as a caption line above the observation text,
  so the grouping is still readable row by row. Rows are read-only text and carry
  **no hover tint** — they stay plain white under the cursor. The columns match
  the User-wise table: # · Observation · Intervention Plan · **Execution Status**
  · **Achieved Level** — there is no separate Marked Date column, the execution
  date is printed **under the level pill** like the User-wise drawer does. Those
  two cells are drawn with **the very same components** as the User-wise table so
  the two cannot drift apart: the status is the shared `obs-badge` (green
  *Executed* / grey *Not Started*, one class map,
  `OBSERVATION_STATUS_CLASSES`) and the level is the shared `obs-level` pill (one
  neutral purple pill for every level — L1..L4 are not colour-coded) sitting over
  the quiet 11px tabular grey date, which carries an "Executed on …" tooltip.
  Colour is
  assigned by domain
  kind — social/emotional rose, motor green, vision/hearing blue, cognitive
  violet, language amber, anything else neutral slate — so a domain reads the
  same way in every drawer and icons carry the meaning. Only the domain level
  collapses (Expand All / Collapse All drives it), and it behaves as a true
  **accordion**: opening a domain closes the one that was open, so only one
  observation table is on screen at a time — clicking an open card closes it, and
  the same single-open rule already governs the student list in the User-wise
  drawer. The grey canvas is the **drawer
  body itself** — `#F1F5F9`, full-bleed and edge to edge, with no inner box or
  frame around the section — so the white cards sit straight on grey in both
  tabs.

### Drawer spacing

Both drawers keep the same rhythm on the grey canvas: 18px above the content and
24px at the sides and bottom (`18px 24px 24px`), a 12px gap between the section
heading and the first card, 12px between cards (`.dom-groups` and
`.student-list`), and cards that pad their rows `12px 14px` with the name/ID pair
3px apart, so the rows breathe without the list feeling stretched. Observation
tables pad cells `12px 14px` in the student drawer and `11px 14px` in the teacher
drawer, with table headers one step tighter.

## Known gaps / follow-ups

- Backend endpoints above are still to be provided by the API team; until then
  dev builds use the mock fixtures.
- Admin identity in `src/layout/navigation.ts` (`ADMIN_SESSION`) is a constant
  to be replaced by the real auth provider when available.
- Sidebar items for modules that have no screen in this build are intentionally
  inert (`aria-disabled`) rather than pointing at invented routes. The two new
  entries — **Student Screening** and **Intervention Plan Executed** — are real
  routes, but their screens are deliberately empty placeholders.

## LMS — Course Management module

Sidebar **LMS → Course Management** (`/lms/course-management`). Nothing about a
course's shape or learning rules is hard-coded: modules, chapters, pages,
assessments, unlock rules and certificate bands are data the admin edits.

**Admin flow: a guided 5-step setup.** Each step asks a few plain-language
questions; anything rarely needed sits behind a "More options" / "Advanced"
link. The step bar shows ✓ when a step is ready or "N to fix" when something
blocks publishing. Learner-facing wording is used throughout ("quiz",
"final exam", "certificate level") instead of system terms.

| Step | What the admin does | Route |
| --- | --- | --- |
| Dashboard | Find courses; drafts show "3 of 5 steps ready · Continue" | `/lms/course-management` |
| Create | Step 1 for a new course (only a name is needed for a draft) | `/lms/course-management/new` |
| 1 Basics | Name, description, audience, thumbnail, optional welcome page | `…/:courseId/basics` |
| 2 Content | Outline of modules → chapters → pages, plus quizzes | `…/:courseId/content` |
| ↳ Chapter editor | Pages and content blocks (text, image, video, PDF, document) | `…/:courseId/chapters/:chapterId` |
| ↳ Quiz editor | Questions; pass mark, tries, time limit; more options folded | `…/:courseId/assessments/:assessmentId` |
| 3 Learning path | How modules open, pass mark + tries for all quizzes, chapter order. A live "What learners will experience" summary. Per-module/per-quiz exceptions and the IF/THEN rules are under *Advanced* | `…/:courseId/path` |
| 4 Certificates | Module certificate on/off + design; course certificate levels set by "starts at %" only (ends and "not passed" are derived, so gaps/overlaps cannot happen) | `…/:courseId/certificates` |
| 5 Review & publish | Dates, how learners join, who can see it, checklist, **Publish** | `…/:courseId/publish` |
| Preview | Learner simulation, from "Preview as learner" in the header | `…/:courseId/preview` |

Old tab URLs (`details`, `introduction`, `structure`, `progression`, `access`)
redirect to the matching step.

**Where things live**

- `src/types/course.ts` — the course data model.
- `src/services/course/progressionEngine.ts` — unlock / completion evaluation and
  the IF-AND-THEN rule engine (also produces the configuration warnings).
- `src/services/course/certificateRules.ts` — score-band validation (gaps,
  overlaps, coverage) and the final-attempt engine: an earned certificate is
  never revoked by a weaker upgrade attempt, the same band is never issued
  twice, and attempt limits are enforced. Scores are floored to a whole percent
  before band lookup.
- `src/services/course/courseValidation.ts` — publish-readiness checks shown as
  the step bar and the Review & publish checklist.
- `src/services/course/courseStore.ts` — **the only persistence point.** This
  build stores courses in `localStorage` (seeded with demo courses; "Reset demo
  data" on the dashboard restores them). Replace `load`/`persist` with the LMS
  API when it exists; screens only call the functions exported there.
- `src/pages/course/*` — screens (code-split via `routes.tsx`);
  `src/components/course/*` — shared course UI; `src/styles/course.css` — styles,
  built only on the existing tokens.

**Editing model.** Every workspace tab edits one shared draft. Unsaved drafts are
kept in `sessionStorage`, so switching tabs, leaving the course or reloading
never loses work; *Save changes* / *Discard* are in the header. *Publish* is
blocked until all errors are fixed (warnings are allowed).

**Prototype limits.** Uploaded videos and documents play/download only in the
session they were added (object URLs); their file name and size are saved.
Images (thumbnails, certificate backgrounds) are stored as data URLs up to
1.5 MB each. In production these go to the media server and the stored block
keeps the returned URL. Drag-and-drop uses native HTML5 events; every reorder is
also available from the item menu (Move up / Move down) for keyboard users.
