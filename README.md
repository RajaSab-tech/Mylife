# MyLife OS — Personal Life Management Application

A calm, minimalist, privacy-focused personal life, B.Tech final-year academic, internship, finance, and productivity management platform.

## Features (All 14 Modules)

1. **Dashboard** — Greeting, date, daily quote, KPI cards, weekly study vs. internship hours chart, today's tasks, quick actions, customizable widget toggles.
2. **Tasks** — Views (Today, Upcoming, All, Completed, Overdue), drag-and-drop ordering, priorities, categories, tags, subtasks CRUD, repeating rules, completion stats.
3. **Private Diary** — Optional extra PIN gate, excluded from global search when locked, 6-prompt daily reflection template, mood tracker, favorite entries, validated image attachments, debounced autosave (`Saving...` / `Saved`).
4. **Notes** — Grid & list views, pastel color labels, pin/favorite/archive, tags, categories, validated image attachments, debounced autosave.
5. **Habits** — Daily/weekly habits, 14-day interactive heatmap grid, accurate current & best streak math, completion percentage, quick-add suggestions.
6. **Attendance Tracker** — College subjects & separate Internship Workday tracker. Exact formula `(Attended / Conducted) × 100`, target warnings, **classes needed to reach target**, and **safe classes that can be missed**.
7. **Study Tracker** — Live study timer (saves completed session automatically), syllabus/assignment/exam tracker, manual session logging, subject-wise Recharts bar chart.
8. **Internship Tracker** — Company/mentor details, structured daily work logs (work completed, technologies, hours, challenges, solutions, learnings, next-day plan), CSV & printable PDF export.
9. **Calendar & Events** — Monthly, Weekly, and Daily Agenda views uniting Events, pending Task deadlines, and Study exams/assignments.
10. **Expense Tracker** — Income & Expense ledger, monthly budgets with warning bars, savings balance, Recharts category breakdown donut chart, CSV export.
11. **Goals & Achievements** — Categories, target dates, milestone checklists that automatically compute progress bars.
12. **Private Documents** — Validated uploads (PDF, PNG, JPG, WEBP, DOC, DOCX, TXT; max 10 MB), sanitized filenames, private IndexedDB Blob vault locally or private Supabase Storage bucket with **60-second signed URLs** (never public URLs).
13. **Analytics & Reports** — Date-filtered trends across tasks, study hours, internship hours, habits, attendance, and spending + CSV & printable PDF exports.
14. **Settings & Security** — Light / Dark / System themes, PBKDF2-SHA256 PIN lock, inactivity auto-lock, diary lock toggle, privacy-masked notifications, AES-256-GCM encrypted JSON backup & validated restore, security audit log, demo data loader/remover, permanent local wipe.
15. **Universal Search (`Ctrl+K` / `⌘K`)** — Searches across Tasks, Notes, Events, Documents, Goals, Internship logs, Study topics, Expenses, and unlocked Diary entries with safe keyword highlighting, date presets, combined filters, sorting, recent searches, and pagination.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Lucide React, Recharts, date-fns, Zod, DOMPurify
- **PWA / Offline:** `vite-plugin-pwa` (caches app shell only; Supabase endpoints explicitly set to `NetworkOnly`)
- **Backend Ready:** Supabase (Auth, PostgreSQL with strict RLS on 21 tables, Private Storage Buckets)
- **Cryptography:** Native Web Crypto API (`PBKDF2-HMAC-SHA256` 210,000 iterations, `AES-256-GCM` authenticated encryption, `SHA-256` backup integrity verification)

---

## Quick Start

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

---

## Connecting Supabase (Cloud Sync, Auth & Private Storage)

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Add your Supabase project URL and **public anon key** (never add `service_role` to frontend code!):
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   ```
3. Run both SQL migrations in your Supabase SQL Editor in order:
   - `supabase/migrations/001_initial_schema.sql` (all 20 requested tables + `security_events`, FTS/GIN indexes, triggers, strict RLS policies, `FORCE ROW LEVEL SECURITY` on diary & documents)
   - `supabase/migrations/002_storage_and_security.sql` (private `documents` and `diary-media` buckets with folder-prefix `auth.uid()` RLS policies)
4. Restart `npm run dev`. MyLife OS will automatically detect your Supabase configuration and enable Email/Password Auth, registration, password reset, and signed-URL document storage.

---

## Honest Security Status & Limitations

- **Zero fake cloud claims:** When `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are not configured, the app runs explicitly in **Local Vault Mode** (IndexedDB on this browser). Nothing leaves your device.
- **Setup guide:** See [.env.example](file:///e:/personal/Mylife/.env.example) and [docs/SUPABASE_RECOVERY.md](docs/SUPABASE_RECOVERY.md) for manual Supabase paused-project restoration instructions.
- **No hardcoded secrets** and no `dangerouslySetInnerHTML` in application code.
- **CSV exports neutralize formula injection** (`=`, `+`, `-`, `@`, tab, CR).
- **Remaining production steps before public hosting:**
  1. Connect your Supabase project and apply both migrations.
  2. Test RLS isolation using **two separate test accounts**.
  3. Deploy a server-side Supabase Edge Function for full `auth.users` account deletion + storage bucket object cleanup.
  4. Register server-side WebAuthn passkeys if you want cryptographic Face ID / fingerprint unlock across devices.
  5. Deploy over HTTPS (e.g., Vercel using the included `vercel.json` security headers).
  6. Note that in Local Vault Mode, full cloud sync of all 20 tables is ready via Supabase Auth + schema migrations, while structured local records live in IndexedDB until you wire table-level sync jobs for your Supabase instance.
