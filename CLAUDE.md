# Ershodani (ارشدني)

## Overview
Imam University Information Systems students can't easily see which courses they can take next semester or what GPA they need; Ershodani shows both on their phone. See PRD.md for scope.

## MVP scope
Pilot: **one hardcoded study plan, Information Systems major (two-semester plan)**. Demo story: the plan for next semester.
Must stories (updated by the design decisions in HANDOFF.md §10):
1. Upload two PDFs from the portal (كشف المقررات المتبقية + السجل الأكاديمي); the site reads them and the student confirms the passed courses. Manual marking stays as a fallback.
2. See the courses to take next semester **according to the plan**: late courses first, then the current level, then locked courses with the course that blocks them. Max 19 hours. **This is the demo, so it must be flawless.**
3. Required semester GPA for a target GPA. GPA scale is out of 5 (confirmed).
Should/Could, now in scope: choose university requirements to fill the remaining hours; save the plan as an image.

In scope since 2026-12-08: **«رتّب جدولك»** builds conflict-free schedules from next term's plan courses, using a static sections file (`web/src/data/sections-<term>.json`) that the owner exports once per term from his own signed-in self-service session (see `docs/update-sections.md`). It replaces the link to Tartebah. No live connection to the university, and never a stored university password.
Out of scope: live seat counts, room details, registering for the student, university portal login/integration, OCR of scanned PDFs, multiple majors or colleges, the very old plans F–H, chat with advisors, any AI feature, real-time features.
Current phase: **getting ready to publish**. Since 2026-12-13 there is **no sign-in and no database**: everything is saved on the student's device in `localStorage` (`web/src/lib/progressStore.js`, key `ershodani.progress.v1`). The data stays on that phone and browser; another device or a cleared browser means uploading the files again. The parsers are in `web/src/features/upload/`; tests use invented data, never a real student's file. Image export and deploy come later.
If I ask for anything out of scope, say so before building it.

## Design
- Read DESIGN.md before any UI work (written on day 2). Until it exists, build plain unstyled structure.
- Arabic only, right-to-left: `<html lang="ar" dir="rtl">`. Use CSS logical properties (`margin-inline-start`, `padding-inline`, `inset-inline-end`), never left/right. No `letter-spacing` on Arabic text.
- Mobile-first: the user is on a phone at night. Design for ~375px width first.
- Design tokens (colours, fonts, spacing) live only in `web/src/tokens.css`. No hard-coded values elsewhere.
- Tone of voice: light Saudi colloquial, like a helpful friend. Short and clear. Example: "حدد المواد اللي خلصتها" (not "يرجى تحديد المقررات المجتازة").

## Stack
| Tech | Why | Version (verified 2026-11-23) |
|---|---|---|
| Node.js LTS | Runs Vite and npm | 26.x LTS (26.13.1) |
| npm | Starter already uses it | bundled with Node |
| JavaScript (no TypeScript) | Simplest for a beginner | — |
| React | Camp starter, huge community | 19.3.1 |
| Vite + @vitejs/plugin-react | Camp starter, fast dev server | 8.3.8 / 6.3.0 |
| React Router (declarative mode, import from `react-router`) | Real URLs per screen; phone back button works | 8.5.1 |
| Plain CSS + `tokens.css` | No extra tool to learn | — |
| State: `useState` + one Context for the student's progress (`StudentContext`) | A few screens don't need a state library | — |
| `localStorage` (built into the browser) | Saves each student's progress on their own device. No account, nothing leaves the phone | — |
| pdfjs-dist (Mozilla) | Reads the two portal PDFs in the browser; the file never leaves the phone. Loaded only on the upload screen | 6.5.438 |
| html-to-image | Saves the plan as an image (share sheet on phones, download on computers). Loaded only when the button is pressed. Approved 2026-11-25 | 1.11.13 |
| @vercel/analytics | Counts visits and pages (no cookies, no personal data) so we know how many students use it. Approved 2026-12-13. Turn it on in Vercel → project → Analytics | 2.0.1 |
| Vitest | Tests the core calculations, the PDF parsers (with invented data only) and the study-plan data | 5.1.0 |
| Vercel (Hobby) | Free hosting for `web/` | — |

Notes:
- Supabase (sign-in + database) was used until 2026-12-13 and removed so the site can be published without accounts or a server. `supabase/migrations/` stays as history; the Supabase project itself was not deleted.
- The study plan is a static JS file, not a database table: it is the same for everyone and read-only.

## Commands
All run inside `web/`:
- Install: `npm install`
- Dev server: `npm run dev`
- Build: `npm run build`
- Preview build: `npm run preview`
- Lint: `npm run lint` *(to confirm: depends on the starter's package.json)*
- Test: `npm test` *(to confirm: add `"test": "vitest"` to package.json when Vitest is installed)*

## Architecture
Feature-based single-page app with no backend: the student's progress is saved in their own browser (`localStorage`). Core logic (eligible courses, required GPA) is pure functions in each feature, separate from UI, and covered by Vitest.

## Project structure
```
ershodani/
├── CLAUDE.md                  # this file
├── PRD.md                     # product requirements
├── DESIGN.md                  # visual design (day 2)
├── design/                    # starter: design references
├── plain/                     # starter: plain reference version
├── example/                   # starter: example code
├── supabase/
│   └── migrations/            # history only: the database used until 2026-12-13
└── web/                       # Vite + React app (deployed to Vercel)
    ├── index.html             # lang="ar" dir="rtl"
    ├── package.json
    └── src/
        ├── main.jsx           # app entry
        ├── App.jsx            # routes
        ├── tokens.css         # design tokens only
        ├── features/
        │   ├── courses/       # passed-courses checklist, eligible list, eligibility.js + test
        │   └── gpa/           # target GPA form, gpa.js + test
        ├── lib/               # progressStore.js (saving on the device), shared helpers
        └── data/              # IS study plan (courses, hours, prerequisites) + mock student data
```

## Build order
1. Screens on mock data, one at a time (checklist → eligible list → GPA form). Logic + tests first for each.
2. Backend and data, one feature at a time (auth → student courses and plan → GPA inputs).
3. Connect each screen to real data, one at a time.

## Deployment
Vercel (Hobby plan), root directory `web/`. No self-managed servers.
No environment variables are needed.

## Working rules for AI agents
- Ask before assuming. For anything that touches more than a couple of files, plan first and wait for my OK.
- One task at a time. Explain non-obvious decisions in plain words: I am a complete beginner (first time coding). Name the concept (e.g. "this is called a prop").
- Talk to me in Arabic; keep code, file names and commands in English.
- Match existing patterns. Clean up what you touch. Look at the result (screenshot, mobile width) before saying a UI change is done.
- Never install a package version published in the last 7 days.
- No new dependencies without asking me first.

## Secrets
- All secrets in environment variables. Never commit `.env` or `.env.local`.
- The site needs no keys today. If one is ever added, only public keys go in the frontend; never a secret key anywhere in `web/`.
- Keep `.gitignore` thorough (`node_modules`, `dist`, `.env*`, `.vercel`). Check it before every push.

## Data rules
- Everything is saved on the device in one `localStorage` key, `ershodani.progress.v1`: `markedPassed`, `chosenElectives`, `load`, `removed`, `current` (courses ticked in «وش تدرس هالترم؟», treated as م), `dropping` (treated as ع), `gpaInputs`, and `record` (the course list read from the two files). `cleanProgress` checks the shape on every read and write. A new upload resets `current` and `dropping`.
- Other small keys start with `ershodani.` (campus, picked sections, courses added in «رتّب جدولك بدون ملفات» at `/schedule/free`, welcomed). «امسح بياناتي من هالجهاز» in the menu erases all of them.
- If a backend is ever added again, schema changes go only through new numbered files in `supabase/migrations/`, with Row Level Security on every table.
- Never store the PDFs, the full name, the student ID or the birth year. Computed results (late, locked, total hours, required GPA) are never stored.

## Input rules
- Validate in the form (e.g. GPA between 0 and 5, hours ≥ 0), and check the saved data's shape when reading it back.
- Never render user input as raw HTML (no `dangerouslySetInnerHTML`).
- File uploads: PDF only, the two portal files. Parse in the browser and store only the course list, never the PDF (it holds the name, student ID and birth year).
