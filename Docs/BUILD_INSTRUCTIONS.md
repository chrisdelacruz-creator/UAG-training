# UAG Phone Training Platform — Scaffolding Build Instructions

**For: Claude CLI in Cursor**
**From: Chris DelaCruz, Sales & Ops Manager, Universal Auto Group**
**Goal:** Stand up the empty scaffolding of a phone skills training platform for our two rooftops (Universal Auto Plaza — GM/Buick/GMC, and Universal CDJR). Content and videos will be added later. This document only covers structure.

---

## Overview

Build a Next.js 15 web app deployed on Vercel, backed by Supabase, with GitHub as the source of truth. Users log in with a **unique 4-digit code per user** (no email/password) so training completion can be tracked per person. The app supports both dealership brands with theme switching based on the user's assigned store.

Do not build lesson content yet. Build the shell that lesson content can drop into later.

---

## Tech Stack (do not deviate without asking)

- **Framework:** Next.js 15 (App Router) + TypeScript
- **Styling:** Tailwind CSS v4
- **UI primitives:** shadcn/ui (install as needed)
- **Database:** Supabase (Postgres)
- **Auth:** Custom 4-digit code flow with bcrypt-hashed codes, cookie sessions via `iron-session`
- **Deployment:** Vercel (auto-deploy from `main` branch)
- **Package manager:** pnpm
- **Node version:** 20 LTS

---

## Confirmed Infrastructure

### Supabase
- **Project name:** `uag-training`
- **Project ID / ref:** `yudmoynivndkjvoqsxnw`
- **Region:** `us-east-1` (closest to Kansas City)
- **Database host:** `db.yudmoynivndkjvoqsxnw.supabase.co`
- **Project URL:** `https://yudmoynivndkjvoqsxnw.supabase.co`
- **Postgres version:** 17
- **Status:** ACTIVE_HEALTHY

Chris will fetch and provide these secrets from Supabase Dashboard → Project Settings → API:
- `anon` public key → goes into `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `service_role` secret key → goes into `SUPABASE_SERVICE_ROLE_KEY` (server-only, never expose to client)

### GitHub
- Chris will provide the repo URL (empty private repo). Suggested name: `uag-phone-training`.

### Vercel
- Chris will link the Vercel project to the GitHub repo. Do not deploy until Phase 6.

**STOP and confirm these credentials with Chris before starting Phase 1.**

---

## Phase 1 — Local Project Scaffolding

1. Initialize a Next.js 15 project with TypeScript, Tailwind, App Router, ESLint, and the `src/` directory.
   ```bash
   pnpm create next-app@latest . --typescript --tailwind --app --eslint --src-dir --import-alias "@/*"
   ```

2. Install core dependencies:
   ```bash
   pnpm add @supabase/supabase-js bcryptjs iron-session zod react-hook-form @hookform/resolvers
   pnpm add -D @types/bcryptjs
   ```

3. Initialize shadcn/ui with the New York style and neutral base color:
   ```bash
   pnpm dlx shadcn@latest init
   ```
   Add these components: `button`, `input`, `label`, `card`, `dialog`, `dropdown-menu`, `table`, `toast`, `form`, `select`, `badge`.

4. Create the folder structure inside `src/`:
   ```
   src/
     app/
       (auth)/
         login/
           page.tsx           # 4-digit code entry
       (app)/
         dashboard/
           page.tsx           # trainee home
         modules/
           page.tsx           # module list
           [id]/
             page.tsx         # single module viewer (placeholder)
         admin/
           users/
             page.tsx         # user management (admin only)
           modules/
             page.tsx         # module management (admin only)
           reports/
             page.tsx         # completion reports (admin/manager)
         layout.tsx           # authed shell with nav
       api/
         auth/
           login/route.ts     # POST 4-digit code
           logout/route.ts
         users/route.ts       # admin CRUD
         modules/route.ts     # admin CRUD
         progress/route.ts    # write progress events
       layout.tsx             # root layout
       page.tsx               # landing → redirects to /login or /dashboard
       globals.css
     components/
       ui/                    # shadcn components land here
       brand/
         BrandProvider.tsx    # store-based theme context
         Logo.tsx             # renders UAP or CDJR logo based on context
       auth/
         CodeEntry.tsx        # 4-digit input component
       nav/
         AppNav.tsx           # top nav, role-aware
     lib/
       supabase/
         client.ts            # browser client
         server.ts            # server client (service role for admin actions)
       auth/
         session.ts           # iron-session config + helpers
         codes.ts             # code generation + verification
       theme/
         brands.ts            # UAP + CDJR color tokens
     types/
       database.ts            # generated from Supabase (placeholder for now)
       app.ts                 # shared app types
   ```

5. Create a `.env.local` file with real Supabase values (Chris will provide keys):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://yudmoynivndkjvoqsxnw.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<from Chris>
   SUPABASE_SERVICE_ROLE_KEY=<from Chris>
   SESSION_SECRET=<generate a 32+ char random string>
   NEXT_PUBLIC_APP_NAME="UAG Phone Training"
   ```
   Also create `.env.example` with the same keys but no values, committed to the repo.

6. Confirm `.env.local` is in `.gitignore` (Next.js does this by default).

---

## Phase 2 — Supabase Schema

The Supabase project (`uag-training`, ref `yudmoynivndkjvoqsxnw`) is already provisioned. Create the migration file, then Chris will run it via Supabase MCP from Claude chat OR paste it into the Supabase SQL editor.

Create `supabase/migrations/0001_initial_schema.sql`:

```sql
-- Enums
create type user_role as enum ('trainee', 'manager', 'admin');
create type store_code as enum ('uap', 'cdjr');
create type module_content_type as enum ('video', 'quiz', 'script', 'mixed');
create type module_status as enum ('draft', 'published', 'archived');

-- Users
create table users (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  store store_code not null,
  role user_role not null default 'trainee',
  code_hash text not null,
  active boolean not null default true,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_users_store on users(store);
create index idx_users_active on users(active);

-- Modules (lessons)
create table modules (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  content_type module_content_type not null,
  status module_status not null default 'draft',
  order_index int not null default 0,
  video_url text,             -- nullable, filled when video is added
  duration_seconds int,       -- nullable
  passing_score int default 80,
  applies_to_stores store_code[] not null default array['uap','cdjr']::store_code[],
  applies_to_roles user_role[] not null default array['trainee']::user_role[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_modules_status on modules(status);
create index idx_modules_order on modules(order_index);

-- Module content blocks (flexible — quiz questions, script sections, video segments, etc.)
create table module_blocks (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references modules(id) on delete cascade,
  block_type text not null,   -- 'video_segment', 'quiz_question', 'script_text', 'reflection'
  order_index int not null default 0,
  payload jsonb not null,     -- flexible content shape
  created_at timestamptz not null default now()
);
create index idx_module_blocks_module on module_blocks(module_id, order_index);

-- Progress tracking (per user per module)
create table module_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  module_id uuid not null references modules(id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  score int,
  attempts int not null default 1,
  unique(user_id, module_id)
);
create index idx_progress_user on module_progress(user_id);
create index idx_progress_module on module_progress(module_id);

-- Attempt log (every meaningful event)
create table attempt_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  module_id uuid references modules(id) on delete set null,
  block_id uuid references module_blocks(id) on delete set null,
  event_type text not null,   -- 'login', 'module_start', 'block_view', 'answer', 'module_complete'
  payload jsonb,
  created_at timestamptz not null default now()
);
create index idx_attempt_log_user on attempt_log(user_id, created_at desc);

-- Row Level Security: enable now, tighten policies in a later phase.
-- service_role bypasses RLS so the admin panel keeps working.
alter table users enable row level security;
alter table modules enable row level security;
alter table module_blocks enable row level security;
alter table module_progress enable row level security;
alter table attempt_log enable row level security;

-- Placeholder policies — replaced in a later pass with real per-role rules.
create policy "service_role_all_users" on users for all using (auth.role() = 'service_role');
create policy "service_role_all_modules" on modules for all using (auth.role() = 'service_role');
create policy "service_role_all_blocks" on module_blocks for all using (auth.role() = 'service_role');
create policy "service_role_all_progress" on module_progress for all using (auth.role() = 'service_role');
create policy "service_role_all_log" on attempt_log for all using (auth.role() = 'service_role');
```

**STOP after creating the migration file.** Tell Chris the file is ready, and Chris will run the migration against project `yudmoynivndkjvoqsxnw` via Supabase MCP.

---

## Phase 3 — Auth Scaffolding (unique 4-digit code per user)

1. In `src/lib/auth/codes.ts`, implement:
   - `generateCode(): string` — random 4-digit string, `0000`–`9999`
   - `hashCode(code: string): Promise<string>` — bcrypt with 10 rounds
   - `verifyCode(code: string, hash: string): Promise<boolean>`
   - `generateUniqueCode(supabase): Promise<string>` — generates + checks uniqueness against existing user codes, retries on collision (log a warning if it retries more than 10 times so we know we're approaching the 10,000-code ceiling)

2. In `src/lib/auth/session.ts`, configure `iron-session` with `SESSION_SECRET`. Session shape:
   ```ts
   type Session = {
     userId: string;
     firstName: string;
     lastName: string;
     store: 'uap' | 'cdjr';
     role: 'trainee' | 'manager' | 'admin';
   }
   ```

3. Build `src/app/api/auth/login/route.ts`:
   - Accept `{ userId: string, code: string }` (user picks name from dropdown, enters code)
   - Reject if user is `active = false` or `locked_until > now()`
   - Verify code against `code_hash`
   - On success: reset `failed_attempts`, set `last_login_at`, create session, write `attempt_log` row with `event_type = 'login'`
   - On failure: increment `failed_attempts`; if >= 5, set `locked_until = now() + 5 minutes`
   - Return `{ ok: true, redirectTo: '/dashboard' }` or `{ ok: false, error: 'invalid' | 'locked' }`

4. Build `src/app/(auth)/login/page.tsx`:
   - Dropdown of active users, grouped by store (UAP / CDJR)
   - 4 input boxes for the code — auto-advance between boxes, mobile-friendly, numeric input mode
   - Submit calls the login route
   - Show generic error messages (don't reveal whether the user or the code was wrong)

5. Build `src/app/api/auth/logout/route.ts` — destroys session, redirects to `/login`.

6. Add `src/middleware.ts` that redirects unauthenticated requests to `/login` (except `/login` itself, `/api/auth/*`, and static assets).

---

## Phase 4 — Brand Theming

1. In `src/lib/theme/brands.ts`:
   ```ts
   export const brands = {
     uap: {
       name: 'Universal Auto Plaza',
       primary: '#0A2540',       // navy — placeholder, confirm against universalkc.com
       accent: '#F26522',        // orange — placeholder
       website: 'universalkc.com',
     },
     cdjr: {
       name: 'Universal CDJR',
       primary: '#0A2540',       // navy — placeholder, confirm against universalcdjr.com
       accent: '#C8102E',        // red — placeholder
       website: 'universalcdjr.com',
     },
   } as const;
   ```
   Chris will confirm exact hex codes against the live sites later — treat these as placeholders.

2. Build `src/components/brand/BrandProvider.tsx` — client component that reads the user's store from session (passed as prop from server layout) and injects CSS variables `--brand-primary` and `--brand-accent` on the root element.

3. Update Tailwind config to expose those variables as classes: `bg-brand-primary`, `text-brand-accent`, etc.

4. `Logo.tsx` renders a text logo for now (`UAP` or `CDJR` in brand colors). Real logo images drop in later.

---

## Phase 5 — Admin Panel (empty shells only)

Build the routes but leave most content as placeholders. Do wire up:

1. `/admin/users`
   - Table listing users (name, store, role, active, last login)
   - "New User" dialog: first name, last name, store, role → creates user with a freshly generated unique 4-digit code, hashes it, and **displays the plaintext code exactly once** in a copy-to-clipboard modal with clear "This code will not be shown again" messaging
   - "Reset Code" action per user → generates a new code, same one-time display
   - Admin only

2. `/admin/modules`
   - Table listing modules (title, status, content_type, order)
   - "New Module" dialog: title, description, content_type → creates a draft module
   - Editing block content comes later — do not build it now
   - Admin only

3. `/admin/reports`
   - Placeholder page: "Completion reports coming soon"
   - Visible to managers and admins

All admin API routes must check `session.role === 'admin'` (or `'manager'` for reports) server-side. Never trust client-side role checks.

---

## Phase 6 — GitHub + Vercel Connection

1. Initialize git, commit everything, push to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial scaffolding"
   git branch -M main
   git remote add origin <REPO_URL_FROM_CHRIS>
   git push -u origin main
   ```

2. Add `vercel.json` at the root:
   ```json
   {
     "framework": "nextjs",
     "buildCommand": "pnpm build",
     "installCommand": "pnpm install"
   }
   ```

3. Instruct Chris to:
   - Confirm the Vercel project is linked to the GitHub repo
   - Add every variable from `.env.local` to Vercel → Project → Settings → Environment Variables (Production, Preview, Development)
   - Trigger the first deployment

---

## Phase 7 — Verification Checklist

Walk through with Chris out loud. All must pass:

- [ ] `pnpm dev` runs without errors on localhost:3000
- [ ] `/login` renders the code entry form with the user dropdown populated
- [ ] Creating a user via `/admin/users` produces a one-time code display
- [ ] Logging in with that code succeeds; wrong code 5x locks the account for 5 min
- [ ] Logged-in user lands on `/dashboard` with the correct brand colors for their store
- [ ] Admin nav is visible to admins only; trainees see none of it
- [ ] `/admin/modules` can create a draft module
- [ ] Push to GitHub `main` triggers a Vercel deploy
- [ ] Deployed URL loads and end-to-end login works in production
- [ ] `attempt_log` records at least one `login` row after a successful sign-in

---

## What NOT to build in this pass

- No lesson content, no quiz-scoring logic, no video player
- No email notifications
- No password reset flow (admin resets codes via `/admin/users`)
- No mobile app, no PWA config
- No analytics dashboards beyond raw `attempt_log`
- No SSO, no Supabase Auth, no OAuth
- No RLS policy tightening beyond service_role (do that in a later pass once auth flow is proven)

These are all future work. Keep the scaffolding clean so they slot in.

---

## Rules for you (Claude CLI)

1. **Stop and confirm with Chris before each Phase.** Do not run the whole document top to bottom.
2. **Do not fabricate credentials.** If Chris hasn't given you a value, stop and ask.
3. **If a command fails, stop and report the error verbatim.** Do not guess at fixes.
4. **Prefer small, reviewable commits** — one per phase minimum.
5. **Ask before installing packages not listed in this document.**
6. **When in doubt about product decisions, defer to Chris.**

---

*End of build instructions. Begin at Phase 1 after confirming credentials with Chris.*
