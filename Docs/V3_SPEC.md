# UAG Phone Training Platform — v3 Build Spec

**For: Claude CLI in Cursor**
**From: Chris DelaCruz, Sales & Ops Manager, Universal Auto Group**
**Continues from:** `BUILD_INSTRUCTIONS.md` (Phases 1–7). Assumes auth, brand theming, and the empty admin shells already exist.
**Goal:** Add the features that make this a real training tool instead of a shell — assigning modules to people, telling them (and their managers) what's outstanding, letting them record phone-skills roleplays for review, issuing completion certificates, and giving managers one place to see where their team stands.

Do not build lesson/quiz content itself in this pass — that's still a separate content workstream. This spec covers structure and flow only, same as the original build instructions.

---

## Before you start

1. Confirm Phases 1–7 of `BUILD_INSTRUCTIONS.md` are actually done and deployed — `pnpm dev` runs, login works, `/admin/modules` and `/admin/users` are functional, not just placeholders.
2. **Stop and confirm with Chris before each phase below**, same rule as before. Do not run the whole document top to bottom.
3. This spec assumes Postgres 17 / Supabase project `uag-training` (ref `yudmoynivndkjvoqsxnw`) from Phase 2. New tables extend that schema — do not recreate existing tables.

---

## Phase 8 — Schema Additions

Create `supabase/migrations/0002_v3_schema.sql`:

```sql
-- Enums
create type assignment_status as enum ('pending', 'in_progress', 'completed', 'overdue');
create type notification_type as enum (
  'assignment_new', 'assignment_due_soon', 'assignment_overdue',
  'roleplay_reviewed', 'certificate_issued', 'module_published'
);
create type recording_status as enum ('submitted', 'in_review', 'reviewed', 'needs_retry');

-- Assignments: a module assigned to a specific user (store-wide assignment = one row per active user in that store, created at assign time — keeps queries simple)
create table assignments (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references modules(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  assigned_by uuid not null references users(id),
  due_at timestamptz,
  status assignment_status not null default 'pending',
  created_at timestamptz not null default now(),
  unique(module_id, user_id)
);
create index idx_assignments_user on assignments(user_id, status);
create index idx_assignments_due on assignments(due_at) where status in ('pending', 'in_progress');

-- Notifications (in-app only — see "What NOT to build")
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  type notification_type not null,
  payload jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index idx_notifications_user on notifications(user_id, read_at, created_at desc);

-- Roleplay recordings
create table roleplay_recordings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  module_id uuid not null references modules(id) on delete cascade,
  block_id uuid references module_blocks(id) on delete set null,
  storage_path text not null,        -- path in Supabase Storage bucket 'roleplay-recordings'
  duration_seconds int,
  status recording_status not null default 'submitted',
  score int,
  reviewer_notes text,
  reviewed_by uuid references users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index idx_recordings_status on roleplay_recordings(status, created_at);
create index idx_recordings_user on roleplay_recordings(user_id);

-- Certificate definitions (what counts as "core phone skills", etc.)
create table certificate_definitions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  required_module_ids uuid[] not null,
  applies_to_stores store_code[] not null default array['uap','cdjr']::store_code[],
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Issued certificates
create table certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  certificate_definition_id uuid not null references certificate_definitions(id),
  pdf_storage_path text,              -- Supabase Storage bucket 'certificates', filled once generated
  issued_at timestamptz not null default now(),
  unique(user_id, certificate_definition_id)
);
create index idx_certificates_user on certificates(user_id);

-- RLS: service_role bypass only, same pattern as Phase 2 — tighten later
alter table assignments enable row level security;
alter table notifications enable row level security;
alter table roleplay_recordings enable row level security;
alter table certificate_definitions enable row level security;
alter table certificates enable row level security;

create policy "service_role_all_assignments" on assignments for all using (auth.role() = 'service_role');
create policy "service_role_all_notifications" on notifications for all using (auth.role() = 'service_role');
create policy "service_role_all_recordings" on roleplay_recordings for all using (auth.role() = 'service_role');
create policy "service_role_all_cert_defs" on certificate_definitions for all using (auth.role() = 'service_role');
create policy "service_role_all_certificates" on certificates for all using (auth.role() = 'service_role');
```

Also create two Supabase Storage buckets (private, not public): `roleplay-recordings` and `certificates`. Access goes through signed URLs generated server-side — never make these buckets public, they contain PII (voices, names).

**STOP after creating the migration file and confirming bucket creation with Chris**, same as Phase 2.

---

## Phase 9 — Assignments

1. `src/lib/assignments/` — `createAssignment(moduleId, userIds[], dueAt?, assignedBy)`, `assignToStore(moduleId, store, dueAt?, assignedBy)` (fans out to all active users in that store at call time — not a live query, so users added later need a fresh assignment).
2. Extend `/admin/modules` — an "Assign" action per module opening a dialog: pick user(s) or "entire store", optional due date. Manager or admin only.
3. `src/app/(app)/dashboard/page.tsx` — add an "Assigned to you" section: outstanding assignments sorted by due date, overdue ones visually flagged.
4. `src/app/api/assignments/route.ts` — CRUD, role-checked server-side (`manager` or `admin` to create/list-all, any authed user to read their own).
5. A scheduled job (Supabase cron function or a simple daily route hit by Vercel Cron) flips `status` to `overdue` when `due_at` has passed and status is still `pending`/`in_progress`, and fires the `assignment_overdue` notification.

---

## Phase 10 — Notifications

In-app only for this pass — no email, no SMS, no push. Keep it simple.

1. `src/lib/notifications/` — `notify(userId, type, payload)` helper, called from assignment creation, roleplay review, certificate issuance, and module publish (module publish notifies everyone the module applies to, per `applies_to_stores`/`applies_to_roles`).
2. Bell icon in `AppNav.tsx` with unread count (`read_at is null`), dropdown listing recent notifications, "mark all read" action.
3. `src/app/api/notifications/route.ts` — list (own only), and a `PATCH` to mark read.
4. Notification payload shapes should carry enough to deep-link (e.g. `{ moduleId, assignmentId }` → clicking navigates to that module).

---

## Phase 11 — Roleplay Recordings

1. A module can have a `roleplay` block type in `module_blocks` (`block_type = 'roleplay_prompt'`, payload holds the scenario script/prompt text).
2. Trainee-facing recorder component `src/components/roleplay/Recorder.tsx` — browser `MediaRecorder` API, audio only for v3 (video is future work, bandwidth/storage cost needs a separate conversation with Chris before committing to it). Record → preview → submit.
3. `src/app/api/roleplay/upload/route.ts` — accepts the audio blob, uploads to the `roleplay-recordings` bucket at a path keyed by `userId/moduleId/timestamp`, inserts a `roleplay_recordings` row with `status = 'submitted'`.
4. Manager-facing review queue `src/app/(app)/admin/roleplay/page.tsx` — list of `submitted`/`in_review` recordings, audio playback via signed URL, score + notes fields, submit sets `status = 'reviewed'`, `reviewed_by`, `reviewed_at`, and fires the `roleplay_reviewed` notification to the trainee.
5. If a manager marks a recording `needs_retry`, the trainee sees that on their module page with the notes and can record again (previous recording stays in `roleplay_recordings` history, not deleted).

---

## Phase 12 — Certificates

1. `/admin/certificates` (admin only) — manage `certificate_definitions`: name, description, which modules are required, which stores it applies to.
2. `src/lib/certificates/checkAndIssue.ts` — run after every `module_progress` completion write: check if the completing user now satisfies any active `certificate_definitions` they don't already hold; if so, generate and issue.
3. PDF generation: use a lightweight server-side approach (`@react-pdf/renderer` or similar — confirm with Chris before adding the dependency, per the "ask before installing packages" rule). Certificate includes: user's full name, certificate name, issue date, dealership brand styling (via `brands.ts`). Upload to `certificates` bucket, store the path.
4. Trainee-facing "My Certificates" section on `/dashboard` — list earned certificates with a download link (signed URL, short expiry, regenerated on click rather than stored long-lived).
5. Fires `certificate_issued` notification on issue.

---

## Phase 13 — Manager Dashboard

Replaces the `/admin/reports` "coming soon" placeholder from Phase 5.

1. Visible to `manager` and `admin` roles. Managers see their own store only; admins see both.
2. Sections:
   - **Completion overview** — % of active trainees complete per published module, broken out by store.
   - **Assignments at risk** — overdue and due-within-3-days assignments, who they belong to.
   - **Roleplay queue** — count of recordings awaiting review, link into `/admin/roleplay`.
   - **Certificates issued** — recent issuances, filterable by certificate type.
   - **Inactive accounts** — users with no `last_login_at` in 14+ days, or `locked_until` currently active (surfaces accounts that need an admin to intervene).
3. Build this as read queries against existing tables (`module_progress`, `assignments`, `roleplay_recordings`, `certificates`, `users`) — no new aggregate tables needed at this scale. If load ever becomes a problem, materialized views are a later optimization, not a v3 concern.

---

## Phase 14 — Verification Checklist

Walk through with Chris out loud. All must pass:

- [ ] Assigning a module to one user shows up in that user's "Assigned to you" dashboard section
- [ ] Assigning a module to "entire store" creates one assignment per active user in that store
- [ ] An overdue assignment flips status and generates a notification (test by backdating a `due_at` in SQL, don't wait days for real)
- [ ] Bell icon shows correct unread count and clears on "mark all read"
- [ ] A trainee can record, preview, and submit a roleplay audio clip
- [ ] A manager can see the submitted recording in the review queue, play it back, score it, and leave notes
- [ ] Scoring a recording notifies the trainee and updates their module view
- [ ] Completing all modules in a `certificate_definitions` row auto-issues a certificate and generates a downloadable PDF
- [ ] Manager dashboard shows correct store-scoped data for a manager, and both stores for an admin
- [ ] All new API routes reject requests from roles that shouldn't have access (test with a trainee session hitting a manager-only route)

---

## What NOT to build in this pass

- No email/SMS/push notifications — in-app only
- No video roleplay recordings — audio only (video is a future conversation about storage cost)
- No certificate template customization UI — one fixed layout per brand for now
- No live/real-time store-wide assignment (adding a user to a store after a store-wide assignment does not retroactively assign them — re-run the assignment)
- No materialized views or analytics infra beyond direct queries
- No RLS policy tightening beyond service_role, consistent with the original v1 scaffolding — still a later pass

---

## Rules for you (Claude CLI)

Same rules as `BUILD_INSTRUCTIONS.md`:

1. Stop and confirm with Chris before each Phase. Do not run the whole document top to bottom.
2. Do not fabricate credentials.
3. If a command fails, stop and report the error verbatim.
4. Prefer small, reviewable commits — one per phase minimum.
5. Ask before installing packages not listed in this document (especially the PDF library in Phase 12).
6. When in doubt about product decisions, defer to Chris.

---

*End of v3 spec. Begin at Phase 8 after confirming Phases 1–7 are complete and deployed.*
