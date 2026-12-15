-- 0048: reports of AI output (tutor replies, sign-scanner results, coach text).
--
-- Google Play's AI-generated content policy requires a way to report offensive
-- AI output without leaving the app. A learner taps "Report" on a reply, picks
-- a reason, and POST /api/ai-report stores one row here, then emails support.
--
-- Numbered 0048 because 0047 is taken by an open branch (PR #145).
--
-- Append-only: a report is a record of what the learner saw. Nobody updates a
-- row; the only delete is the cascade when the account is deleted.
--
-- RLS: a signed-in learner may INSERT a row for themselves only, and nobody
-- reads through the API at all, not even their own reports (there's no select
-- policy and no select grant). The admin page reads with the service role
-- (src/lib/supabase/admin.ts), which bypasses RLS.

create table public.ai_content_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Where the reply was shown.
  surface text not null
    check (surface in ('tutor', 'scanner', 'coach_plan', 'session_recap', 'second_opinion')),
  -- Which provider wrote it (the tutor's x-tutor-provider value), when known.
  provider text check (char_length(provider) <= 40),
  reason text not null check (reason in ('offensive', 'unsafe', 'other')),
  note text check (char_length(note) <= 500),
  -- The reply as the learner saw it, and what they asked. The route truncates
  -- both so a row stays near 4 KB; these checks are the backstop.
  reply text not null check (char_length(reply) between 1 and 3000),
  prompt text check (char_length(prompt) <= 1000),
  created_at timestamptz not null default now()
);

alter table public.ai_content_reports enable row level security;

-- Supabase grants every privilege on new public tables to anon,
-- authenticated and service_role by default. Take all of it back, then give
-- each role only what it needs. No role gets UPDATE: reports are append-only.
revoke all on public.ai_content_reports from anon, authenticated, service_role;
grant insert on public.ai_content_reports to authenticated;
grant select, insert, delete on public.ai_content_reports to service_role;

create policy "ai_content_reports_insert_own"
  on public.ai_content_reports
  for insert
  to authenticated
  with check (user_id = auth.uid());

create index ai_content_reports_created_idx on public.ai_content_reports (created_at desc);
create index ai_content_reports_user_idx on public.ai_content_reports (user_id);

comment on table public.ai_content_reports is
  'Learner reports of AI output (Play AI-generated content policy). Insert-own via RLS; read only by the service role.';
