# Clipescu: shared PRD (contract for both builders)

Version 1.7, 12 December 2026. Change from 1.6: new points rules (section 27). Change from 1.5: achievements now follow the team's catalogue docs/Clipescu-Trofee.xlsx, 14 trophies with 6 tiers each (section 26). Change from 1.4: clippers dashboard, full clipper profile, data-driven achievements with custom icons, game-style interaction (section 25). Change from 1.3: fan map and top fans (section 24). Change from 1.2: achievements named (section 23.3). Change from 1.1: campaign points, achievements, campaign applications, animation rules (section 23). Change from 1.0: analytics added (section 22, schema additions in section 15, seed in section 17). Event: HACKSTAGE, Bucharest, 12 to 13 December 2026. Track: Fans & Audience.

This file is the contract. Both builders (Petru with Claude, Alex with ChatGPT) give it to their AI tool together with their own PRD (02 or 03). Nothing in this file changes during the 24 hours without both builders agreeing out loud.

Scope of this build: a 24-hour hackathon demo that is honest about what is real and what runs on demo data. It is not a production launch. Sections that a production PRD needs but a 24-hour demo does not are marked "N/A" with the reason.

PRD language is English so the coding tools read it cleanly. All user-facing UI copy is Romanian. Code, table names and comments are English.

---

## 0. Product in one paragraph

Clipescu is an in-house clipping platform for an entertainment group. A company in the group (label, festival, creator network, film studio) uploads a long video once. AI transcribes it, picks the best moments and builds a library of vertical clips with captions. Clippers (fans and small creators) take a clip or request their own with a prompt, edit it anywhere, upload the final version, and AI reviews it against campaign rules. Approved clips earn cash per verified view, plus points, missions and bonus rewards. The company sees a superfan score that ties clips to results.

Five modules: (1) AI clipping, (2) AI review, (3) superfan score, (4) missions and rewards, (5) analytics. Analytics (section 22) answers one question per artist: what should we post next.

What is real in the demo: AI clipping from a prompt, AI review, all UI, realtime leaderboard, QR guest join.
What runs on demo data, said openly on stage: view counts, stream lift, comments, payouts, all analytics.

---

## 1. Auth and accounts

Provider: Supabase Auth.

- R1.1 Email and password sign-up and login for clippers at `/inregistrare` and `/login`.
- R1.2 Email confirmation is turned OFF in the Supabase project for the demo. Reason: no time to wait for emails on stage.
- R1.3 Guest join: `/join/[code]` asks for a nickname only, then calls `supabase.auth.signInAnonymously()` and creates a `profiles` row with `is_guest = true`, `role = 'clipper'`.
- R1.4 Company and group accounts are seeded, not self-registered. There is no public sign-up for companies.
- R1.5 Session handling: `@supabase/ssr` cookies, middleware refreshes the session on every request.
- R1.6 Password hashing: handled by Supabase Auth (bcrypt). No custom hashing.
- R1.7 Password reset: N/A for the demo. Reason: seeded accounts and email off. Supabase reset flow is one setting away in production.
- R1.8 Rate limiting on auth routes: Supabase Auth built-in limits only. No custom limiter in the demo.
- R1.9 After login, redirect by role: clipper to `/campanii`, company to `/companie`, group_admin to `/grup`.

## 2. Roles and permissions

Roles live in `profiles.role`: `clipper`, `company`, `group_admin`.

| Action | clipper | company | group_admin |
|---|---|---|---|
| Browse live campaigns | yes | yes | yes |
| Join a campaign, request prompt clip, upload submission | yes | no | no |
| See own submissions, points, rewards | yes | no | no |
| Create and edit campaigns of own company | no | yes | yes (any company) |
| Upload source video, approve or hide library clips | no | own company | any |
| Resolve human review queue | no | own company | any |
| See superfan score and results | no | own company | any |
| Create companies and company users | no | no | yes |
| Run the demo view simulator | no | no | yes |
| View public leaderboard | yes (also logged out) | yes | yes |

## 3. Admin panel (company dashboard)

Owner: Petru. Routes under `/companie`. Details in PRD 02.

## 4. Superadmin panel (group dashboard)

Owner: Petru. Routes under `/grup`. Details in PRD 02.

- API keys and secrets: server-side only, in environment variables (see section 11). Never in the client bundle, never in the repo. Encryption at rest: N/A beyond what Vercel and Supabase provide, reason: 24-hour demo, no secrets stored in the database.
- Plan and pricing config: N/A, reason: single owner, no plans.
- Feature flag: one flag, `DEMO_MODE`, enables the view simulator and the "DEMO" ribbon.

## 5. Billing

N/A for the demo. Reason: no real money moves in 24 hours. Clipper earnings are a computed ledger value (`clipper_stats.earnings_ron`) shown in the UI with the label "Simulat". Production note: payouts would run through Stripe Connect, not built here.

## 6. Core features

Split by owner. Full flows, empty states and error states are in PRD 02 and PRD 03. Shared rules that both sides must implement identically are in section 16 of this file.

## 7. Marketing site

Owner: Alex. One public landing page at `/`, aimed only at clippers. No company lead form, because the platform has a single owner.

Sections, in order:
1. Hero: headline "Postezi clipuri cu artistii tai. Castigi bani si bilete." Subline, button "Incepe acum".
2. Live numbers strip: active campaigns, clippers, total verified views (from the database).
3. Problem: "Faci clipuri oricum. Acum sunt platite."
4. How it works: 3 steps (Alegi o campanie, Postezi clipul tau, Castigi la vizualizari).
5. Active campaigns: 3 cards pulled from live campaigns.
6. Rewards: money first, then bonuses (merch, bilet de o zi, abonament si meet and greet).
7. Quality rule: "Calitate, nu cantitate" with the daily cap explained.
8. Leaderboard preview: top 5 of the featured campaign, live.
9. FAQ: 6 questions (cat castig, cand sunt platit, ce reguli sunt, cate clipuri pe zi, de ce a fost respins clipul meu, am nevoie de urmaritori).
10. Final call to action: "Intra in prima campanie".

N/A: testimonials (reason: no real users yet, and invented testimonials are not acceptable), pricing page (no pricing), about, contact form, blog (reason: not needed to recruit clippers in a demo).

## 8. Legal and compliance

- `/regulament`: real content, the rules in section 16, in Romanian. Owner: Alex.
- Privacy policy, terms, cookie policy, refund policy, GDPR banner, data export and deletion: N/A for the demo, reason: no real personal data beyond seeded and guest nicknames, no tracking cookies. Required before any real launch.

## 9. SEO

- Landing page: title "Clipescu: clipuri platite cu artistii tai", meta description, Open Graph image. Owner: Alex.
- sitemap.xml, robots.txt, schema.org, canonical URLs, blog SEO: N/A, reason: demo is shown by link and QR, not found by search.

## 10. Transactional email

N/A. Reason: email confirmation is off and there are no real payouts. Production provider would be Resend.

## 11. Security

Environment variables:

| Name | Used by | Exposed to browser | Where it lives |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | app, worker | yes | Vercel env, `.env.local` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | app | yes | Vercel env, `.env.local` |
| `SUPABASE_SERVICE_ROLE_KEY` | server actions, worker | no | Vercel env (server), `.env.local` |
| `ANTHROPIC_API_KEY` | worker, server | no | `.env.local`, Vercel env (server) |
| `LLM_MODEL` | worker, server | no | default `claude-sonnet-5-5` |
| `OPENAI_API_KEY` | worker (speech to text) | no | `.env.local` |
| `TRANSCRIBE_MODEL` | worker | no | default `whisper-1`, verify in current docs at kickoff |
| `NEXT_PUBLIC_APP_URL` | app (QR code) | yes | Vercel env |
| `DEMO_MODE` | app, worker | no | `true` for the event |
| `SIM_KEY` | simulator route | no | random string, `.env.local` and Vercel env (server) |
| `SEED_PASSWORD` | seed script | no | `.env.local` only |
| `FFMPEG_PATH` | worker | no | `.env.local`, default `ffmpeg` |

Rules:
- `.env.local` is in `.gitignore`. A committed `.env.example` lists names with empty values.
- Row Level Security is enabled on every table. Policies in section 15.
- Any write that crosses users (points, stats, verdicts, simulator) runs server-side with the service role key.
- Input validation with `zod` on every server action and route handler.
- File uploads: video only (`video/mp4`, `video/quicktime`), max 500 MB for source, max 100 MB for submissions.
- XSS: React escaping only, no `dangerouslySetInnerHTML`. CSRF: Next.js server actions built-in origin check.
- Dependency audit: `npm audit` once at hour 18, fix only critical items.

## 12. Errors and observability

- Custom `app/not-found.tsx` and `app/error.tsx` with Romanian copy.
- Worker logs every job start, end and failure to the console and to `jobs.error`.
- A `/grup/jobs` page lists the last 50 jobs with status. This is the debugging screen during the event.
- Sentry and uptime monitoring: N/A, reason: 24-hour demo watched by its builders.

## 13. Testing and debugging

- One seed script, `supabase/seed.sql`, section 17.
- Each phase in PRD 02 and 03 ends with a manual test checklist.
- Joint QA phase at hours 18 to 20, in section 18.
- Automated tests: N/A, reason: 24 hours. One exception: unit tests for the points and score functions (pure functions, 10 minutes to write, they protect the numbers shown on stage).

## 14. Deployment and ops

- Hosting: Vercel, one production project, deployed from `main`.
- Database, auth, storage, realtime: Supabase cloud, one project.
- Fallback: Supabase local via the Supabase CLI and Docker, same migrations and seed. Switch by changing the two Supabase variables in `.env.local` and running the app locally.
- The worker runs on Petru's laptop, not on Vercel. Reason: ffmpeg and long jobs do not fit serverless limits.
- Internet: phone hotspot, not venue wifi.
- CI and backups: N/A, reason: 24-hour demo. Git is the backup. Commit at every merge slot.

---

## 15. Data model (frozen)

Postgres, schema `public`. All ids are `uuid default gen_random_uuid()`. All tables have `created_at timestamptz default now()`.

```sql
create type role_t as enum ('clipper','company','group_admin');
create type company_type_t as enum ('label','festival','creator_network','film');
create type campaign_status_t as enum ('draft','library_review','live','ended');
create type source_status_t as enum ('uploaded','transcribing','transcribed','clipping','ready','failed');
create type clip_origin_t as enum ('auto','prompt');
create type clip_status_t as enum ('pending','processing','ready','approved','hidden','failed');
create type job_type_t as enum ('transcribe','auto_clip','prompt_clip','review_submission','analyze_comments');
create type job_status_t as enum ('queued','running','done','failed');
create type submission_status_t as enum ('uploaded','reviewing','approved','rejected','human_review','posted');
create type platform_t as enum ('tiktok','instagram','youtube');

create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null, slug text unique not null,
  type company_type_t not null, logo_url text,
  created_at timestamptz default now());

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role role_t not null default 'clipper',
  display_name text not null,
  company_id uuid references companies(id),
  is_guest boolean not null default false,
  created_at timestamptz default now());

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id),
  code text unique not null,              -- short code for QR, e.g. 'NOVA1'
  title text not null, artist_name text not null, track_title text,
  description text, cover_url text,
  status campaign_status_t not null default 'draft',
  rate_per_1k_ron numeric not null default 10,
  budget_ron numeric not null default 5000,
  min_views_threshold int not null default 3000,
  max_paid_views_per_clip int not null default 500000,
  daily_submission_cap int not null default 3,
  result_label text not null default 'ascultari',  -- 'ascultari' | 'bilete' | 'vizionari trailer'
  rules jsonb not null default '{}',
  starts_at timestamptz, ends_at timestamptz,
  created_at timestamptz default now());

create table campaign_members (
  campaign_id uuid references campaigns(id) on delete cascade,
  clipper_id uuid references profiles(id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (campaign_id, clipper_id));

create table source_videos (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  storage_path text not null, duration_s numeric,
  status source_status_t not null default 'uploaded',
  transcript jsonb,            -- {segments:[{start,end,text}], words:[{start,end,word}]}
  created_at timestamptz default now());

create table library_clips (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  source_video_id uuid not null references source_videos(id) on delete cascade,
  origin clip_origin_t not null default 'auto',
  requested_by uuid references profiles(id),
  prompt text,
  start_s numeric, end_s numeric,
  title text, hook_text text, pick_reason text,
  path_captioned text, path_clean text, thumbnail_path text,
  status clip_status_t not null default 'pending',
  created_at timestamptz default now());

create table jobs (
  id uuid primary key default gen_random_uuid(),
  type job_type_t not null, payload jsonb not null default '{}',
  status job_status_t not null default 'queued',
  error text, started_at timestamptz, finished_at timestamptz,
  created_at timestamptz default now());

create table submissions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  clipper_id uuid not null references profiles(id) on delete cascade,
  library_clip_id uuid references library_clips(id),
  storage_path text,                    -- null for guest demo posts
  caption text, platform platform_t not null default 'tiktok',
  post_url text,
  status submission_status_t not null default 'uploaded',
  verdict jsonb,                        -- [{rule, pass, detail}]
  verdict_reason text,
  first_pass boolean,                   -- approved without rejection before
  appealed boolean not null default false,
  is_simulated boolean not null default false,
  posted_at timestamptz,
  created_at timestamptz default now());

create table submission_metrics (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references submissions(id) on delete cascade,
  captured_at timestamptz default now(),
  views int not null default 0, likes int not null default 0,
  comments int not null default 0, shares int not null default 0,
  saves int not null default 0,
  is_simulated boolean not null default true);

create table comment_samples (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references submissions(id) on delete cascade,
  platform platform_t not null, body text not null,
  sentiment text, mentions_artist boolean, quotes_lyrics boolean,
  created_at timestamptz default now());

create table campaign_results (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  day date not null, value int not null,   -- streams, tickets or trailer views
  is_baseline boolean not null default false,
  unique (campaign_id, day));

create table scores (
  submission_id uuid primary key references submissions(id) on delete cascade,
  impact numeric, reaction numeric, consistency numeric, total numeric,
  est_result int, computed_at timestamptz default now());

create table point_events (
  id uuid primary key default gen_random_uuid(),
  clipper_id uuid not null references profiles(id) on delete cascade,
  campaign_id uuid references campaigns(id) on delete cascade,
  submission_id uuid references submissions(id) on delete cascade,
  kind text not null, points int not null,
  created_at timestamptz default now());

create table clipper_stats (
  clipper_id uuid references profiles(id) on delete cascade,
  campaign_id uuid references campaigns(id) on delete cascade,
  display_name text not null,
  points int not null default 0, verified_views int not null default 0,
  approved_clips int not null default 0, earnings_ron numeric not null default 0,
  superfan_score numeric not null default 0, level text not null default 'Bronz',
  streak_days int not null default 0, updated_at timestamptz default now(),
  primary key (clipper_id, campaign_id));

create table missions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references campaigns(id) on delete cascade,
  code text not null, title text not null, description text,
  target int not null default 1, reward_points int not null default 0);

create table mission_progress (
  mission_id uuid references missions(id) on delete cascade,
  clipper_id uuid references profiles(id) on delete cascade,
  progress int not null default 0, completed_at timestamptz,
  primary key (mission_id, clipper_id));

create table rewards (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id),
  title text not null, description text, image_url text,
  min_level text not null default 'Bronz', cost_points int not null default 0,
  stock int not null default 10);

create table reward_claims (
  id uuid primary key default gen_random_uuid(),
  reward_id uuid references rewards(id), clipper_id uuid references profiles(id),
  status text not null default 'requested', created_at timestamptz default now());
```

v1.1 analytics additions. Nothing is built yet, so fold these into the single migration:

```sql
alter table campaigns add column artist_slug text not null default 'nova';
alter table library_clips add column moment_type text, add column hook_type text;
alter table submissions
  add column moment_type text, add column hook_type text,
  add column length_s numeric, add column posted_hour int;
alter table submission_metrics
  add column avg_watch_s numeric, add column completion_rate numeric,
  add column skip_rate numeric, add column sends int not null default 0,
  add column profile_visits int not null default 0,
  add column follows int not null default 0,
  add column sound_clicks int not null default 0;

create table submission_audience (
  submission_id uuid primary key references submissions(id) on delete cascade,
  age jsonb,        -- {"13-17":0.22,"18-24":0.48,"25-34":0.21,"35+":0.09}
  gender jsonb,     -- {"f":0.68,"m":0.32}
  cities jsonb,     -- [{"name":"Bucuresti","share":0.31}, ...] top 5
  traffic jsonb,    -- {"for_you":0.82,"following":0.07,"search":0.05,"profile":0.04,"other":0.02}
  retention jsonb,  -- [100,71,58,...] percent still watching at each second
  created_at timestamptz default now());

create table artist_insights (
  artist_slug text primary key,
  company_id uuid references companies(id),
  summary jsonb not null,
  generated_at timestamptz default now());
```

RLS for the two new tables: select for the owning company and group_admin; writes by the service role only.

Realtime: enable on `clipper_stats`, `library_clips`, `submissions`, `jobs`.

Storage buckets: `sources` (private), `clips` (public read), `submissions` (private), `covers` (public read).

RLS policies (keep them this simple):
- `companies`, `campaigns` where status is `live` or `ended`, `library_clips` where status is `approved`, `clipper_stats`, `missions`, `rewards`: select for everyone, including anon.
- `profiles`: select own row; group_admin selects all.
- `campaign_members`, `submissions`, `mission_progress`, `reward_claims`, `point_events`: clipper selects and inserts own rows (`clipper_id = auth.uid()`).
- `library_clips`: a clipper also selects rows where `requested_by = auth.uid()` in any status, and inserts rows with `origin = 'prompt'`, `requested_by = auth.uid()`.
- `jobs`: authenticated insert only; select for company and group_admin.
- Company users: full access to rows whose `company_id` (directly or through `campaign_id`) equals their `profiles.company_id`.
- group_admin: full access everywhere.
- Everything else (verdicts, metrics, scores, stats, point events): written only by the service role.

Helper SQL functions `auth_role()` and `auth_company_id()` read from `profiles` and are used in policies.

## 16. Shared business rules (both sides implement exactly this)

Clip rules checked by AI review (rule codes are fixed, used in `submissions.verdict`):

| Code | Rule | How it is checked in the demo |
|---|---|---|
| `from_material` | Clip comes from the campaign material | Transcript of the upload overlaps the source transcript |
| `format` | Vertical, 15 to 60 seconds | ffprobe width, height, duration |
| `credits` | Caption names the artist and track | String match on caption |
| `ad_label` | Caption carries the paid content mark | Caption contains `#ad` or `#publicitate` |
| `meaning` | Editing does not change what the artist said | LLM compares clip transcript to source context |
| `banned` | No other brands, politics, personal attacks | LLM on transcript and caption |
| `duplicate` | Not near-identical to an approved clip of the same clipper in this campaign | Time range overlap above 80 percent |

Verdict outcomes: all pass gives `approved`; any hard fail (`format`, `credits`, `ad_label`, `duplicate`, `from_material`) gives `rejected` with the reason; LLM uncertainty on `meaning` or `banned` gives `human_review`.

Daily cap: a clipper may upload at most `campaigns.daily_submission_cap` submissions per campaign per calendar day (Europe/Bucharest). Gold and Platinum levels get cap plus 2.

Payable views for a submission:
`payable = 0 if views < min_views_threshold else min(views, max_paid_views_per_clip)`
`earnings_ron = payable / 1000 * rate_per_1k_ron`

Points (function `computePoints`, owner Alex, file `lib/points/rules.ts`):

| Kind | Points |
|---|---|
| `views` | 1 per 100 verified views, cap 5000 per clip |
| `first_pass` | +50 when approved with `first_pass = true` |
| `own_angle` | +100 when the clip came from a prompt clip requested by this clipper |
| `streak_3` | daily points times 1.2 |
| `streak_7` | daily points times 1.5 |
| `impact_bonus` | clip points times 1.25 when score total is above campaign median |
| `violation` | -100 on rejection for `banned` or `meaning` |

Levels by total points across campaigns: Bronz 0, Argint 2000, Aur 10000, Platina 50000.

Superfan score (function `computeScore`, owner Petru, file `lib/score/score.ts`), 0 to 100 per submission:
- Impact, 50 percent: campaign lift = sum of `campaign_results.value` on campaign days minus baseline average times days. Each clip gets a share equal to its share of total campaign views. Normalised 0 to 100 against the best clip in the campaign. `est_result` stores the estimated count and the UI labels it "estimare".
- Reaction, 30 percent: 60 percent positive-comment ratio, 20 percent share of comments that mention the artist or quote lyrics, 20 percent shares per 1000 views normalised.
- Consistency, 20 percent: half first-pass approval rate of the clipper, half active days in the last 7 divided by 7.
`clipper_stats.superfan_score` is the average of the clipper's submission totals in that campaign.

Fraud flags (shown as badges in the company dashboard, computed on metrics): engagement ratio `(likes+comments+shares)/views < 0.005`, or views jump above 20000 between two readings with no engagement change. A flagged submission shows "Plata blocata, verificare" and is excluded from payable views.

## 17. Seed data (one script, both builders use it)

Everything is fictional and the app shows a "DEMO" ribbon when `DEMO_MODE=true`.

- Companies: "Label Demo" (label), "Festival Demo" (festival), "Studio Demo" (film).
- Users (password for all: set at the event, stored in `.env.local` as `SEED_PASSWORD`): `grup@clipescu.test` group_admin; `label@clipescu.test`, `festival@clipescu.test` company; `clipper1@clipescu.test` to `clipper12@clipescu.test` clippers with Romanian display names.
- Campaigns: "NOVA: Miez de noapte" (Label Demo, code `NOVA1`, live, result_label ascultari), "Festival Demo 2027: early bird" (Festival Demo, code `FEST1`, live, result_label bilete), one draft campaign.
- For `NOVA1`: 14 baseline days and 10 campaign days in `campaign_results`; 30 submissions spread over 12 clippers with metrics; 200 comment samples in Romanian; missions (`first_clip`, `own_angle`, `three_week`, `ten_k`, `top_ten`); rewards (Tricou, Bilet de o zi, Abonament complet si meet and greet).
- `clipper_stats` recomputed at the end of the seed.

v1.1 seed change: Label Demo runs three artist campaigns instead of one, so analytics can show three different audiences. All three artists are invented for the demo.

| artist_slug | Campaign title | Code | Genre in the demo | Designed pattern (section 22.6) |
|---|---|---|---|---|
| `nova` | NOVA: Miez de noapte | `NOVA1` | pop | Young female audience, TikTok, short funny clips win |
| `radu-k` | Radu K: Betonul | `RADU1` | trap | Young male audience, punchline quotes win, late night, YouTube Shorts strong |
| `ilinca-dor` | Ilinca Dor: Scrisori | `ILIN1` | ballad | Audience 25 plus, Instagram, longer emotional stories win, many sends |

Each artist campaign gets 40 submissions with full metrics, one `submission_audience` row per submission, 14 baseline days and 10 campaign days of results, and 150 comment samples. The generator lives in `lib/sim/personas.ts` and `supabase/seed-analytics.ts` (owner Alex) so the seed and the live simulator produce the same patterns.

The source video for the live demo is uploaded during the event through the real flow, not seeded.

## 18. Joint phases

### Phase S0, hour 0 to 1: foundation (Petru drives, Alex watches and confirms)
- Create repo, Next.js 15 App Router, TypeScript, Tailwind, shadcn/ui.
- Create Supabase project, run the migration from section 15, storage buckets, realtime.
- Generate `types/database.ts` with the Supabase CLI.
- `lib/supabase/{client,server,admin}.ts`, middleware, role redirect.
- Design tokens and shared components (section 19).
- Seed script, first version.
- Deploy empty shell to Vercel.

Definition of done: both builders pull `main`, run `npm run dev`, log in as a seeded clipper and a seeded company user, and see an empty page for their area. `types/database.ts` compiles.

### Merge slots
Hours 4, 8, 11, 14. At each slot both stop, merge to `main`, run the app, click through the other person's area for two minutes, fix breakage before continuing.

### Phase J1, hour 14 to 18: end to end
One clip travels the whole path: company uploads source, library appears, company approves, clipper requests a prompt clip, downloads, uploads a submission, AI approves one and rejects one, points appear, leaderboard moves, score shows in the company dashboard.

Definition of done: the path above works twice in a row on the deployed site without touching the database by hand.

### Phase J2, hour 18 to 20: QA and polish
Checklist: every page on a phone at 390 px; QR join from three phones at once; empty states; a failed job shows a readable error; DEMO ribbon visible; Romanian copy has no English leftovers; `npm audit` critical items.

Hour 20: feature freeze. Nothing new after this.

### Phase J3, hour 20 to 22: recordings and rehearsal
- Record one 20 to 30 second screen capture per module (clipping, review, score, missions), plus the QR moment. These are the fallback if a live step fails.
- Rehearse the 3 minute demo three times with a timer.
- Pre-process the demo source video so the library is ready; keep one prompt for the live clip.

Hours 22 to 24: reserve.

## 19. Design system (frozen at hour 1)

- Fonts via `next/font`: Space Grotesk for headings, Inter for body.
- Colors (Tailwind theme names): `bg #0B0B0F`, `surface #15151C`, `border #26262F`, `text #F5F5F7`, `muted #9A9AA8`, `primary #C6FF3D` (text on primary is `#0B0B0F`), `light #E9FFB5`, `deep #4C6117`, `accent #FF6FFF` (palette chosen on 12 December; text on accent is `#0B0B0F`), `danger #FF4D5E`, `warn #FFB020`, `ok #2BD67B`.
- Radius 16 px on cards, 999 px on pills. Spacing on a 4 px grid.
- Shared components in `components/ui`: Button, Card, Badge, Input, Textarea, Dialog, Tabs, Table, Progress, Toast, EmptyState, PageHeader, StatTile, VideoCard, DemoRibbon.
- Status badge colors are the same everywhere: approved ok, rejected danger, human_review warn, reviewing and processing accent.

## 20. Repo layout and ownership

```
app/(marketing)/            Alex   landing, /regulament
app/(auth)/                 shared login, inregistrare (Alex builds, Petru reviews)
app/(clipper)/              Alex   /campanii, /campanii/[id], /panou, /recompense
app/join/[code]/            Alex   QR guest join
app/clasament/[code]/       Alex   public leaderboard, big screen mode
app/(company)/companie/     Petru  company dashboard
app/(group)/grup/           Petru  group dashboard, /grup/jobs
app/api/sim/tick/           Alex   demo view simulator
worker/                     Petru  job runner (Node, runs on laptop)
lib/ai/, lib/video/, lib/score/, lib/review/   Petru
lib/points/, lib/missions/, lib/sim/           Alex
lib/supabase/, components/ui/, types/, supabase/   shared, frozen after hour 1
```

Rule: you do not edit files in the other person's folders. If you need a change there, you ask. Shared folders change only at a merge slot.

## 21. The interface between the two halves

Alex's side talks to Petru's side only through these rows:

1. Prompt clip request (a collage: 2 to 5 pieces of the source video, joined in the order of the video, saved in `library_clips.segments`; nothing is generated; decided on 12 December): Alex inserts `library_clips` (`origin 'prompt'`, `status 'pending'`, `requested_by`, `prompt`, `campaign_id`, `source_video_id`) and a `jobs` row (`type 'prompt_clip'`, `payload {library_clip_id}`). Petru's worker fills the paths and sets `status 'approved'` (prompt clips skip company approval in the demo) or `'failed'`. Alex's page listens on realtime for that row.
2. Submission review: Alex uploads the file to bucket `submissions`, inserts `submissions` (`status 'uploaded'`) and a `jobs` row (`type 'review_submission'`, `payload {submission_id}`). Petru's worker sets `status`, `verdict`, `verdict_reason`, `first_pass`, then calls `onSubmissionReviewed(submissionId)` from `lib/points/hooks.ts` (written by Alex).
3. Metrics: Alex's simulator inserts `submission_metrics` rows and calls `recomputeStats(clipperId, campaignId)` from `lib/points/stats.ts`. It then calls `computeScoreForSubmission(submissionId)` from `lib/score/index.ts` (written by Petru).

4. Analytics fields: Alex's simulator and seed generator fill the v1.1 metric columns and `submission_audience` from the artist persona. Petru's review handler copies `moment_type` and `hook_type` from the library clip to the submission and sets `length_s` from ffprobe. Petru's pages only read.

Function signatures are fixed:

```ts
// lib/points/hooks.ts (Alex)
export async function onSubmissionReviewed(submissionId: string): Promise<void>
// lib/points/stats.ts (Alex)
export async function recomputeStats(clipperId: string, campaignId: string): Promise<void>
// lib/score/index.ts (Petru)
export async function computeScoreForSubmission(submissionId: string): Promise<void>
```

At hour 1 each builder commits a stub of their functions (empty body) so the other side can import them from the start.

## 22. Analytics (v1.1)

Owner: Petru for screens and aggregation, Alex for the demo data generator.

### 22.1 Principle

Every chart must answer a posting decision for one artist. A chart that does not change what gets posted next is left out. Views are shown, but never alone.

The six decisions the analytics answer:
1. What kind of moment works for this artist?
2. Which opening stops the scroll?
3. How long should the clip be?
4. Which platform and which hour?
5. Who is actually watching?
6. Did attention turn into results?

### 22.2 Metric dictionary

| Metric | Formula | Answers | Source in production | Public or owner only |
|---|---|---|---|---|
| Views | count | Reach | Post page | Public |
| Skip rate | skipped in first 3 s / initial plays | Did the opening work | Instagram insights; derived from retention on TikTok | Owner only |
| Average watch time | total watch time / plays | Did it hold attention | Platform insights | Owner only |
| Completion rate | average watch time / length | Did people stay to the end | Platform insights | Owner only |
| Retention curve | percent still watching per second | Where exactly people leave | Platform insights | Owner only |
| Engagement rate | (likes+comments+shares+saves) / views | Did people react | Post page | Public |
| Share rate | shares / views | Is it worth passing on | Post page | Public |
| Sends per reach | DM sends / reach | Is it "this is for you" content | Instagram insights | Owner only |
| Save rate | saves / views | Do people want it again | Post page on TikTok, insights on Instagram | Mixed |
| Follows per 1,000 views | follows / views * 1000 | Does it sell the artist | Platform insights | Owner only |
| Sound clicks per 1,000 views | sound page taps / views * 1000 | Did they go toward the track | Platform insights | Owner only |
| Result lift | campaign results minus baseline | Did it move streams, tickets or trailer views | Company's own distribution or ticketing data | Company data |
| Estimated result per clip | lift shared by views and timing | Which clip contributed | Computed | Estimate, labelled as such |
| Audience split | age, gender, top cities | Who is watching | Platform insights | Owner only |
| Traffic source | For You, following, search, profile | Is it reaching new people | Platform insights | Owner only |
| Comment themes | LLM over comment text | What people say | Post page | Public |

Consequence for the product: owner-only metrics need the clipper to connect their account, or to submit an insights export, as a condition for payouts above a threshold. This is stated on the rules page. In the demo all of it is demo data.

### 22.3 Content attributes (what makes the analytics useful)

Each clip carries three attributes, so performance can be grouped by them:

- `moment_type`: `funny`, `emotional`, `quote`, `performance`, `behind_scenes`, `story`
- `hook_type`: `question`, `bold_claim`, `cold_open`, `text_teaser`, `reaction`
- length bucket from `length_s`: `15-20`, `21-30`, `31-45`, `46-60`

The LLM sets `moment_type` and `hook_type` in the same call that picks or cuts a library clip (handlers `auto_clip` and `prompt_clip`). The review handler copies them to the submission. This costs no extra API call.

### 22.4 Screens

All under `app/(company)/companie`.

**A. `/companie/analytics`: compare artists**
- One column per artist of the company (three in the demo).
- Rows: verified views, completion rate, skip rate, share rate, follows per 1,000, result lift, cost per result.
- Under the table, one generated sentence per artist: "La NOVA merg clipurile amuzante de 15 pana la 20 de secunde pe TikTok."
- Purpose on stage: one glance shows three artists need three different kinds of clips.

**B. `/companie/artisti/[slug]`: artist page**
1. Tiles: clips, verified views, completion rate, share rate, result lift with the campaign's label, cost per result.
2. "Ce functioneaza": grid of `moment_type` by four metrics (completion, share rate, follows per 1,000, estimated result). Best cell per column highlighted.
3. "Ce deschidere opreste scroll-ul": table of `hook_type` with skip rate, sorted best first.
4. "Cat de lung": bar chart of completion rate and share rate by length bucket.
5. "Unde si cand": grid of platform by posting hour block (06-12, 12-18, 18-22, 22-02), colour by engagement rate.
6. "Cine se uita": age bars, gender split, top five cities, traffic source split.
7. "De la vizualizare la rezultat": funnel with views, engaged viewers, sound clicks, follows, estimated result.
8. "Cele mai bune si cele mai slabe": top five and bottom five clips by superfan score, with the reason in one line ("deschidere slaba: 61 la suta au plecat in 3 secunde").
9. "Ce spun oamenii": three comment themes with counts and one example each.
10. "Brief pentru urmatoarea campanie": five bullet points generated by the LLM from the aggregates above (what to cut, which hook, length, platform, hour, what to avoid). Cached in `artist_insights`. Button "Regenereaza".

**C. Clip detail drawer** (opens from any clip row)
- The video, attributes, verdict.
- Retention curve with the biggest drop marked and labelled with the second.
- All metrics from 22.2 for this clip next to the artist's median.
- Comments sample with sentiment.

Charts use the `recharts` package. Every analytics screen carries a small line "Date demo" when `DEMO_MODE=true`.

### 22.5 Honest statistics rule

A group (a moment type, a hook type, a length bucket, an hour block) with fewer than 5 clips shows "Date insuficiente" instead of a number. The generated brief must not recommend anything based on such a group.

### 22.6 Demo personas (targets for the generator)

The generator draws each clip's metrics from these targets with random noise of about 15 percent, so the three artists look clearly different.

| | NOVA | Radu K | Ilinca Dor |
|---|---|---|---|
| Audience age, largest group | 18-24 (48 percent), then 13-17 | 18-24 (52 percent), then 13-17 | 25-34 (41 percent), then 35 plus |
| Gender | 68 percent women | 71 percent men | 63 percent women |
| Top cities | Bucuresti, Cluj-Napoca, Iasi | Bucuresti, Constanta, Craiova | Bucuresti, Timisoara, Brasov |
| Best platform | TikTok | YouTube Shorts, then TikTok | Instagram |
| Best hour block | 18-22 | 22-02 | 12-18 |
| Best moment type | funny, behind_scenes | quote, performance | emotional, story |
| Worst moment type | story | emotional | funny |
| Best hook | reaction | bold_claim | question |
| Best length | 15-20 s | 21-30 s | 46-60 s |
| Completion rate, best group | 62 percent | 55 percent | 41 percent |
| Completion rate, worst group | 24 percent | 22 percent | 19 percent |
| Skip rate, best hook | 28 percent | 31 percent | 35 percent |
| Skip rate, worst hook | 58 percent | 60 percent | 55 percent |
| Signature strength | share rate 2.4 percent | follows per 1,000: 9 | sends per reach 3.1 percent |
| Result lift over baseline | plus 38 percent | plus 52 percent | plus 21 percent |
| Comment tone | playful, quotes the chorus | hype, quotes punchlines | personal stories, grateful |

The point the demo makes with these: the same clip recipe fails on two of the three artists, and the platform shows which recipe fits each.

### 22.7 Definition of done for analytics

With seed data loaded: the compare page shows three clearly different columns; each artist page renders all ten blocks in under 2 seconds; the brief for each artist names a different moment type, hook, length and platform; a group with fewer than 5 clips shows "Date insuficiente"; the clip drawer marks the biggest retention drop.

## 23. Rewards v1.2: campaign points, achievements, applications, motion

This section overrides earlier text where they differ. Cash per verified view stays the base pay. Everything here is bonus and reputation.

### 23.1 Schema additions (fold into the single migration)

```sql
alter table campaigns
  add column campaign_points int not null default 500,
  add column requires_approval boolean not null default false;

alter table campaign_members
  add column status text not null default 'accepted',   -- 'requested' | 'accepted' | 'rejected'
  add column note text,
  add column decided_at timestamptz;

create table achievements (
  code text primary key, title text not null, description text not null,
  icon text not null,          -- lucide-react icon name
  sort int not null default 0);

create table clipper_achievements (
  clipper_id uuid references profiles(id) on delete cascade,
  achievement_code text references achievements(code),
  campaign_id uuid references campaigns(id),
  unlocked_at timestamptz default now(),
  primary key (clipper_id, achievement_code));
```

RLS: `achievements` and `clipper_achievements` are readable by everyone. Writes by the service role only. A company user can update `campaign_members.status` for its own campaigns. Realtime on `clipper_achievements` and `campaign_members`.

### 23.2 Campaign points

Each campaign carries a fixed value set by the company when it creates the campaign: `campaign_points`. The marketplace card shows it ("500 de puncte pe clip valid").

A clipper earns `campaign_points` once for each clip in that campaign that is approved and passes `min_views_threshold`. Point event kind: `campaign_clip`. The daily cap already limits how many times a day this can happen. View points and the other bonuses from section 16 stay as they are.

### 23.3 Achievements

Naming rule: in the UI these are always called "Achievements" (the English word, also in Romanian copy). Code identifiers stay as `achievements`, `clipper_achievements`, `AchievementIcon`, `AchievementRow`, `checkAchievements`, so nothing already generated has to be renamed. In the UI write the titles with Romanian diacritics (Prima tăietură, Din prima dublă, Încălzire, În topuri, Mână curată).

Achievements are icons unlocked by objectives. They are permanent, shown on the clipper's profile, next to the clipper's name on the leaderboard (first three), and to companies when they review applicants.

| Code | Title | Unlocks when | Icon |
|---|---|---|---|
| `first_clip` | Prima taietura | 1 approved clip | Scissors |
| `first_pass_5` | Din prima dubla | 5 clips approved on the first try | Target |
| `own_angle_3` | Regizor | 3 approved clips made from own prompt | Lightbulb |
| `views_10k` | Incalzire | one clip passes 10,000 verified views | Flame |
| `views_100k` | Hit | one clip passes 100,000 verified views | Rocket |
| `streak_7` | Turneu de 7 zile | approved clip on 7 days in a row | CalendarCheck |
| `top_10` | In topuri | ends a campaign in the top 10 | Medal |
| `podium` | Headliner | ends a campaign in the top 3 | Trophy |
| `clean_10` | Mana curata | 10 approved clips and zero `banned` or `meaning` rejections | ShieldCheck |
| `multi_artist` | Festivalier | approved clips for 3 different artists | Users |

Owner of the engine: Alex, `lib/achievements/award.ts`, function `checkAchievements(clipperId: string): Promise<string[]>` returning newly unlocked codes. Called at the end of `onSubmissionReviewed` and `recomputeStats`. Idempotent.

Shared components (Alex builds in `components/ui`, Petru imports): `AchievementIcon` (one achievement, locked or unlocked state, tooltip with title and description) and `AchievementRow` (a clipper's achievements in a row, with a count when more than five).

The seed gives the 12 demo clippers different achievement sets, so the applicants list looks varied.

### 23.4 Campaign applications

A campaign with `requires_approval = true` does not let clippers in directly.

- Clipper side (Alex): the button reads "Aplica la campanie". It inserts `campaign_members` with `status 'requested'` and an optional note. The clipper sees "Cererea ta asteapta raspuns". Library downloads, prompt requests and uploads are locked until `accepted`. On acceptance the page unlocks through realtime, with the unlock animation.
- Company side (Petru): `/companie/campanii/[id]/clipperi`, two tabs, "Cereri" and "Acceptati". Each applicant row shows display name, level, superfan score, verified views, first-pass approval rate, the `AchievementRow`, and the note. Buttons "Accepta" and "Respinge". Sorting by score, by level, by number of achievements.
- Campaigns with `requires_approval = false` keep the instant join. The QR guest flow always uses such a campaign.

In the seed: `NOVA1` is open, `RADU1` requires approval and has 5 pending applicants.

### 23.5 Motion

Libraries: `motion` (the framer-motion package) and `canvas-confetti`. Presets live in `lib/motion/presets.ts` (shared, written at hour 1) so both halves move the same way.

| Moment | Animation |
|---|---|
| Achievement unlocked | Full-screen overlay, icon scales in with a glow, title fades up, confetti burst, closes on tap or after 2.5 s |
| Points earned | Number counts up on the tile; a "+50" chip floats up and fades |
| Level up | Progress bar fills, level name swaps with a flip, confetti |
| Rank change on leaderboard | Rows slide to their new position (layout animation), the moved row flashes once |
| Verdict arrives | Status badge morphs; approved draws a check mark, rejected shakes once |
| Clip being generated | Shimmer skeleton, then the clip card pops in |
| Application accepted | Lock icon opens, locked areas fade in |
| Mission progress | Bar fills smoothly; completed mission gets a check and a short pulse |
| Cards, buttons, tabs, page changes | Hover lift, tap scale 0.97, tab underline slides, pages fade in 150 ms |
| Charts | Bars and lines draw in on first view |

Rules: no animation longer than 400 ms except achievement unlock and level up; nothing blocks input; `prefers-reduced-motion` turns everything into simple fades; list animations are capped at 30 items.

## 24. Fan map and top fans (v1.4)

Two blocks added to the artist analytics page. They complete the superfan idea: where the artist's audience is, and who the most engaged fans are.

### 24.1 Purpose

1. Where the fans are. The company sees in which cities the audience of each artist is concentrated, so it knows where to book a show, where to target ads and where to push tickets.
2. Who the most engaged fans are. People who comment often and positively are the best candidates to become clippers. The company invites them into a campaign from the same screen.
3. Quality of reaction. Fans who quote lyrics and name the artist weigh more than generic comments.

### 24.2 Where the data comes from (say this honestly)

- City data comes from the audience statistics of each clip (`submission_audience.cities`), weighted by the clip's views. It is not read from individual comments, because platforms do not show a commenter's city.
- Top fans come from public comments: the commenter's handle is public on every platform.
- In the demo both run on demo data.

### 24.3 Schema migration (new migration file, S0 is already done)

```sql
alter table comment_samples
  add column author_handle text,
  add column comment_likes int not null default 0;

create table fan_invites (
  id uuid primary key default gen_random_uuid(),
  artist_slug text not null,
  platform platform_t not null,
  handle text not null,
  campaign_id uuid references campaigns(id),
  invited_by uuid references profiles(id),
  created_at timestamptz default now(),
  unique (artist_slug, platform, handle));
```

`fan_invites` is written through a server action that checks the role and uses the service role key. Select for the owning company and group_admin. `submission_audience.cities` now holds the top 8 cities instead of 5.

### 24.4 Block "Harta publicului" (owner Petru)

- Aggregation `getArtistCities(artistSlug)` in `lib/analytics/aggregate.ts`: for each city, estimated viewers = sum over the artist's clips of (clip views times city share). Returns city, estimated viewers, share of the artist's total, rank.
- Display: a map of Romania with one circle per city, circle area proportional to estimated viewers, colour by share. Hover or tap shows city, estimated viewers and share.
- Next to the map: the ranked list of the 8 cities with bars, and one generated sentence, for example "58 la suta din publicul NOVA este in Bucuresti, Cluj-Napoca si Iasi."
- Map rendering: `react-simple-maps` with a Romania outline saved locally at `public/geo/romania.json` (a simplified outline is enough; it is a data file, downloaded once). City coordinates in `lib/analytics/cities.ts`:

| City | lat | lng |
|---|---|---|
| Bucuresti | 44.43 | 26.10 |
| Cluj-Napoca | 46.77 | 23.60 |
| Iasi | 47.16 | 27.59 |
| Timisoara | 45.76 | 21.23 |
| Constanta | 44.18 | 28.63 |
| Craiova | 44.32 | 23.80 |
| Brasov | 45.65 | 25.61 |
| Galati | 45.44 | 28.05 |
| Ploiesti | 44.94 | 26.02 |
| Oradea | 47.05 | 21.92 |
| Sibiu | 45.80 | 24.15 |
| Arad | 46.19 | 21.31 |
| Pitesti | 44.86 | 24.87 |
| Bacau | 46.57 | 26.91 |
| Targu Mures | 46.54 | 24.56 |
| Baia Mare | 47.66 | 23.58 |
| Suceava | 47.65 | 26.26 |
| Buzau | 45.15 | 26.82 |

- Fallback if the map costs more than 30 minutes: ship the ranked list with bars and the sentence, without the map.
- On the compare page add one row: top three cities per artist.

### 24.5 Block "Top fani din comentarii" (owner Petru)

- Aggregation `getTopFans(artistSlug)`: group the artist's `comment_samples` by `platform` and `author_handle`. For each fan: number of comments, number of different clips commented on, share of positive comments, number of comments that quote lyrics or name the artist, total likes on their comments, date of last comment.
- Fan score = comments + 2 times lyric or artist mentions + different clips commented on, multiplied by (0.5 + positive share). Sort by fan score, show the top 10. Fans with fewer than 3 comments are left out.
- Table columns: rank, handle with platform icon, comments, clips, positive share, lyric quotes, last active, and a button "Invita in campanie".
- The button opens a small dialog to choose one of the artist's live campaigns, then inserts `fan_invites`. The row then shows "Invitat". In production the invitation is a link the team sends in a reply or a message; in the demo it only records the invite.
- Above the table, one line: "Fanii care comenteaza cel mai des sunt cei mai buni candidati de clipperi."

### 24.6 Demo data (owner Alex)

- Each artist gets a pool of 60 commenter handles, invented and clearly fictional. Comment authorship follows a steep distribution: about 10 handles write a third of all comments, so a clear top 10 appears.
- Heavy commenters are mostly positive and quote lyrics more often than the rest.
- City shares per artist extend the personas of section 22.6 to 8 cities:
  - NOVA: Bucuresti 0.31, Cluj-Napoca 0.15, Iasi 0.12, Timisoara 0.08, Brasov 0.07, Constanta 0.06, Sibiu 0.04, Oradea 0.03
  - Radu K: Bucuresti 0.34, Constanta 0.13, Craiova 0.11, Ploiesti 0.08, Galati 0.07, Pitesti 0.05, Bacau 0.04, Buzau 0.03
  - Ilinca Dor: Bucuresti 0.27, Timisoara 0.13, Brasov 0.11, Cluj-Napoca 0.10, Sibiu 0.07, Iasi 0.06, Targu Mures 0.05, Arad 0.04
  The remainder is "alte orase". Each clip's shares vary around these by about 15 percent.

### 24.7 Definition of done

Each of the three artist pages shows a different map and a different top 10; inviting a fan changes the row to "Invitat" and survives a refresh; the sentence under the map names the right three cities.

## 25. Clippers dashboard, clipper profile and game-style gamification (v1.5)

This section overrides sections 23.3 and 23.5 where they differ.

### 25.1 Achievements become data-driven

The list of achievements is no longer fixed in the PRD. It comes from the team's spreadsheet, and the icons come from the team's asset files. The ten achievements in section 23.3 are only the fallback if the spreadsheet is missing.

New migration:

```sql
alter table achievements
  add column category text,                 -- e.g. 'clipuri', 'vizualizari', 'constanta', 'clasament', 'calitate'
  add column tier text,                     -- 'bronz' | 'argint' | 'aur' | 'legendar'
  add column metric text,                   -- see the metric list below
  add column threshold numeric,
  add column points_reward int not null default 0,
  add column icon_path text,                -- e.g. '/achievements/first_clip.svg'
  add column is_secret boolean not null default false;

alter table clipper_achievements add column seen boolean not null default false;

alter table profiles
  add column avatar_url text,
  add column bio text,
  add column featured_achievements text[] not null default '{}';   -- up to 3 codes shown in the profile header

create table clipper_events (
  id uuid primary key default gen_random_uuid(),
  clipper_id uuid not null references profiles(id) on delete cascade,
  kind text not null,          -- 'achievement' | 'level_up' | 'points' | 'mission' | 'rank_up' | 'accepted' | 'verdict' | 'streak'
  payload jsonb not null default '{}',
  seen boolean not null default false,
  created_at timestamptz default now());
```

RLS: a clipper selects and updates `seen` on own `clipper_events`; inserts by the service role. Realtime on `clipper_events`.

Import: `scripts/import-achievements.ts` (owner Alex), run with `npx tsx`, reads `docs/achievements.xlsx` with the `exceljs` package and upserts into `achievements`. Expected columns: `code`, `title`, `description`, `category`, `tier`, `metric`, `threshold`, `points`, `icon`. If the spreadsheet uses other column names, map them in one object at the top of the script. Rows with an unknown metric are imported and shown, but never unlock automatically; the script prints them.

Icons: files live in `public/achievements/`, named by achievement code or by the `icon` column. `AchievementIcon` renders the file from `icon_path`; when the file is missing it falls back to a lucide icon so nothing breaks.

Supported metrics for the generic rule engine (`checkAchievements` evaluates `value >= threshold`):

| Metric | Meaning |
|---|---|
| `approved_clips` | approved clips, all campaigns |
| `first_pass_clips` | clips approved on the first try |
| `prompt_clips` | approved clips made from own prompt |
| `max_clip_views` | verified views of the clipper's best clip |
| `total_views` | verified views, all clips |
| `streak_days` | longest run of days with an approved clip |
| `best_rank` | best final rank in a campaign (lower is better, so the rule is `value <= threshold`) |
| `clean_clips` | approved clips while having zero `banned` or `meaning` rejections |
| `artists_count` | different artists with at least one approved clip |
| `campaigns_count` | campaigns with at least one approved clip |
| `missions_completed` | completed missions |
| `total_points` | points, all campaigns |
| `level_index` | 0 Bronz, 1 Argint, 2 Aur, 3 Platina |
| `superfan_score` | best campaign superfan score |

`getAchievementProgress(clipperId)` in `lib/achievements` returns, for every achievement, `{code, unlocked, value, threshold, percent}`. Locked achievements show a progress ring from it.

Rarity: each achievement shows "Detinut de X la suta dintre clipperi", computed from `clipper_achievements`.

### 25.2 Clippers dashboard (company and group)

Routes: `/companie/clipperi` (clippers who joined or applied to the company's campaigns) and `/grup/clipperi` (all). Owner of the page: Petru. It is built from Alex's shared components, so it looks like the rest of the gamification.

- Top tiles: clippers, active in the last 7 days, achievements unlocked in the last 7 days, average superfan score.
- Two views with a toggle:
  - Cards: avatar, name, level ring, points, superfan score, three featured achievements, achievements count.
  - Table: name, level, points, superfan score, verified views, approved clips, first-pass rate, earnings, streak, achievements count with `AchievementRow`, campaigns, last active.
- Third view "Matrice": rows are clippers, columns are achievements, a lit cell means unlocked. Column header shows the icon and how many clippers have it.
- Filters: campaign, artist, level, "has achievement" (multi-select), active this week. Search by name. Sort by any table column.
- Clicking a clipper opens the clipper profile (25.3) in the same tab group. This replaces the profile drawer from requirement P5.5.
- From the applicants page (23.4) the same card component is used.

### 25.3 Clipper profile

Route: `/clipper/[id]`, readable by everyone; the clipper edits own profile at `/panou/profil`. Owner: Alex. The visual design, banners, frames and icon treatment are Alex's.

- Header: avatar with a level frame, name, level and XP bar to the next level, three featured achievements, superfan score, rank badge of the best campaign.
- Stat tiles: verified views, approved clips, first-pass rate, earnings (own profile and company view only), streak, campaigns, artists.
- "Achievements": the full grid, grouped by category. Unlocked ones in colour with unlock date and rarity; locked ones dimmed with a progress ring and the objective; secret ones shown as "?" until unlocked. Counter "12 din 40".
- "Activitate": timeline of events (achievement, level, mission, rank).
- "Cele mai bune clipuri": top 3 by superfan score, playable.
- "Campanii": campaigns joined with rank and points in each.
- Own profile only: pick the three featured achievements, edit avatar and bio.

### 25.4 Game-style interaction

Goal: the clipper side feels like a game. Every action gives immediate, animated feedback. Owner: Alex. Libraries: `motion`, `canvas-confetti`.

Mechanism: every reward writes a `clipper_events` row. The clipper app listens on realtime and also reads unseen events on load, plays them one after another from a queue, then marks them seen. This is how an animation plays exactly once, even if the clipper was offline when it happened.

| Element | Behaviour |
|---|---|
| XP bar | Always visible in the clipper header. Points fly from where they were earned into the bar, the bar fills, the number ticks up |
| Level up | Full-screen moment: level frame morphs to the new level, burst, the new unlocks listed one by one |
| Achievement unlock | Screen dims, a card flips to reveal the icon, a shine sweeps across it, particles in the tier colour, title and rarity appear, button "Vezi profilul". Tier decides the intensity: legendar gets the longest sequence |
| Achievement grid | Cards tilt toward the pointer, unlocked ones shine on hover, locked ones shake on tap and show what is missing ("inca 2 clipuri") |
| Progress rings | Animate from the old value to the new one each time progress changes |
| Missions | Shown as quest cards. A finished mission shows a button "Revendica"; pressing it opens the reward and the points fly to the XP bar |
| Streak | A flame next to the avatar that grows with the streak length and pulses when today's clip is approved |
| Leaderboard | Rows slide to new positions; a toast "Ai urcat pe locul 4" and "L-ai depasit pe [name]" when the rank improves |
| Verdict | Approved: check mark draws, card glows green, points fly out. Rejected: one shake, the reason slides open |
| Clip generation | Animated waveform and step labels while waiting, then the clip card drops in |
| Application accepted | A lock opens, the campaign unlocks with a sweep |
| Toast queue | Small rewards stack as toasts bottom right, at most three visible |
| Numbers | Every number that changes ticks to its new value |
| Buttons and cards | Press scale, hover lift, ripple on primary actions |
| Phone | `navigator.vibrate` short pulse on unlock and level up, where supported |
| Sound | Off by default, a toggle in the header. Three short sounds: points, unlock, level up |

Rules: sequences are skippable with a tap; nothing blocks navigation for more than 3 seconds; at most one full-screen moment at a time, the rest wait in the queue; `prefers-reduced-motion` reduces everything to fades; company pages use calm motion only (count-up, chart draw, row slide), no confetti.

### 25.5 Definition of done

Importing the spreadsheet fills `achievements` and the grid shows the team's icons; unlocking an achievement for a logged-in clipper plays the unlock sequence once and never again; the clippers dashboard shows all three views with working filters; opening a clipper from the dashboard shows the full profile; the matrix view makes it obvious at a glance who has what.

## 26. Achievements v1.6: the team's catalogue (14 trophies, 6 tiers)

Source of truth: `docs/Clipescu-Trofee.xlsx` (sheets "Catalog" and "Trepte") and the icon files in `docs/Iconite trofee/Iconite/`. This section replaces section 23.3 and section 25.1 completely. Sections 25.2, 25.3 and 25.4 stay, read with the changes below.

Wording in the UI: the section is called "Achievements". Each item keeps its own name from the catalogue. Tier names are Comun, Neobisnuit, Rar, Epic, Legendar, Exclusiv, written with Romanian diacritics in the UI (Neobișnuit).

### 26.1 Model

Each achievement is one trophy with six tiers. A clipper holds each trophy at most once; the profile shows the highest tier reached, and reaching a new tier replaces the icon. The collection therefore has 14 slots.

Migration (the two tables hold only seed data, so they are dropped and recreated):

```sql
drop table if exists clipper_achievements;
drop table if exists achievements;

create table achievements (
  code text primary key,                 -- e.g. 'primul-cut'
  category text not null,                -- 'creativitate' | 'competitie' | 'public' | 'loialitate' | 'speciale'
  title text not null,
  indicator text not null,               -- the Romanian sentence from the catalogue
  metric text not null,
  thresholds int[] not null,             -- six values, Comun to Exclusiv
  has_entry_condition boolean not null default false,
  entry_text text,
  symbol text,
  sort int not null default 0);

create table clipper_achievements (
  clipper_id uuid references profiles(id) on delete cascade,
  achievement_code text references achievements(code),
  eligible boolean not null default true,   -- false until a special trophy's entry condition is met
  value numeric not null default 0,
  tier int not null default -1,             -- -1 none, 0 Comun ... 5 Exclusiv
  tier_dates jsonb not null default '{}',   -- {"0":"2026-12-12T10:00:00Z", ...}
  updated_at timestamptz default now(),
  primary key (clipper_id, achievement_code));

alter table clipper_stats add column final_rank int;
alter table profiles add column og_number int;      -- 1 to 100, set at the first approved clip
```

Keep from section 25.1: `profiles.avatar_url`, `profiles.bio`, `profiles.featured_achievements`, and the `clipper_events` table. Drop from 25.1: the extra columns on `achievements` and the spreadsheet column mapping.

RLS as before: both tables readable by everyone, writes by the service role. Realtime on `clipper_achievements`.

Two rules for the engine:
- Value and tier never go down. `value = max(stored, computed)`, `tier = highest index whose threshold is <= value`. This also keeps seeded history intact.
- A tier change writes one `clipper_events` row of kind `achievement` with `{code, tier, previous_tier}`.

### 26.2 Catalogue

| Code | Category | Title | Metric | Comun | Neobisnuit | Rar | Epic | Legendar | Exclusiv |
|---|---|---|---|---|---|---|---|---|---|
| `primul-cut` | creativitate | Primul Cut | approved clips, total | 1 | 3 | 5 | 10 | 25 | 50 |
| `din-prima` | creativitate | Din Prima | clips approved on the first try, total | 5 | 10 | 20 | 40 | 75 | 150 |
| `mana-lui-midas` | creativitate | Mana lui Midas | complete sets of 5 distinct clips with at least 100,000 verified views each | 1 | 2 | 3 | 5 | 8 | 12 |
| `top-10` | competitie | Top 10 | campaigns ended in places 1 to 10 | 1 | 3 | 5 | 10 | 25 | 50 |
| `podium` | competitie | Podium | campaigns ended in places 1 to 3 | 1 | 2 | 4 | 8 | 15 | 30 |
| `campion` | competitie | Campion | campaigns won | 1 | 2 | 3 | 5 | 7 | 10 |
| `da-mai-departe` | public | Da mai departe | highest number of shares recorded on a single clip | 100 | 250 | 500 | 1000 | 5000 | 10000 |
| `multi-artist` | loialitate | Multi-Artist | different artists with at least one approved clip | 3 | 5 | 7 | 10 | 15 | 20 |
| `fan-adevarat` | loialitate | Fan Adevarat | approved clips for the same artist (best artist counts) | 5 | 10 | 25 | 50 | 75 | 100 |
| `veteran` | loialitate | Veteran | distinct calendar months with at least one approved clip, Bucharest time, not necessarily consecutive | 12 | 15 | 18 | 24 | 30 | 36 |
| `og-clipper` | speciale | OG Clipper | approved clips, total (including the first) | 1 | 5 | 10 | 25 | 50 | 100 |
| `founding-member` | speciale | Founding Member | active months counted from the first eligible month | 1 | 2 | 3 | 6 | 9 | 12 |
| `jackpot` | speciale | Jackpot | approved clips counted from the jackpot clip onward | 1 | 7 | 17 | 27 | 47 | 77 |
| `dark-horse` | speciale | Dark Horse | campaigns won (including the first) | 1 | 2 | 3 | 5 | 7 | 10 |

Entry conditions for the four special trophies, checked once and stored in `eligible`:
- OG Clipper: the clipper is among the first 100 clippers with an approved clip (`profiles.og_number` is set).
- Founding Member: at least one approved clip inside the launch period. The period comes from two env variables, `LAUNCH_START` and `LAUNCH_END`. For the event, set it to the hackathon weekend.
- Jackpot: one verified reading shows exactly 777,777 views on a clip.
- Dark Horse: the clipper wins the first campaign joined.

Competition counting: a win counts for Top 10, Podium and Campion; places 2 and 3 count for Top 10 and Podium; places 4 to 10 count for Top 10 only.

Final ranks: `finalizeCampaign(campaignId)` in `lib/achievements` sets `campaigns.status = 'ended'`, writes `clipper_stats.final_rank` by points, then runs the engine for every member. A button "Incheie campania" in the group demo page calls it. On stage this is a strong moment: ending a campaign hands out trophies live.

The seed loads this table from `docs/Clipescu-Trofee.xlsx` with `scripts/import-achievements.ts` (`exceljs`): sheet "Catalog", header row is the one starting with "Categorie", tier columns in the order above. If the file is missing, the script falls back to the table in this section.

### 26.3 Tiers

| Index | Tier | Look | Colour token | Icon | On unlock |
|---|---|---|---|---|---|
| 0 | Comun | silver | `tier-comun #C0C6CF` | static | icon and name appear at once |
| 1 | Neobisnuit | lime green | `tier-neobisnuit #C6FF3D` | static | icon and name appear at once |
| 2 | Rar | electric blue | `tier-rar #2D7BFF` | static | icon and name appear at once |
| 3 | Epic | violet | `tier-epic #7C5CFF` | animated | one pulse lights the symbol |
| 4 | Legendar | gold | `tier-legendar #F5B93A` | animated | a ray crosses the metal and leaves sparks |
| 5 | Exclusiv | iridescent | gradient | animated | colours split into a prismatic halo |

Rules from the catalogue, which override section 25.4 where they differ:
- The first three tiers stay static, also at unlock. The interface around them still moves (card pops in, points fly to the XP bar, progress bar fills), but the icon does not.
- Epic, Legendar and Exclusiv animate on tap for at most 400 ms and on unlock for at most 2.5 seconds.
- In the leaderboard, in the dashboard table and matrix, and with reduced motion, all icons are static.
- On the profile, the tier name is written next to the colour, so colour is never the only signal.

The icon files are static PNGs. The motion for the top three tiers is done in code over the image: a violet wave along the outline for Epic, a light sweep with sparks for Legendar, a slow hue shift with a prismatic halo for Exclusiv.

### 26.4 Icons

- Source files: `docs/Iconite trofee/Iconite/{category}-{code}-{tier}.png`, where tier is one of `comun`, `neobisnuit`, `rar`, `epic`, `legendar`, `exclusiv`. Example: `creativitate-primul-cut-rar.png`.
- The source files are 200 to 530 KB each, 79 files, about 28 MB in total. They must not be served as they are. `scripts/build-icons.ts` (owner Alex, `sharp` package) writes `public/achievements/{category}-{code}-{tier}.webp` at 512 px and `...-sm.webp` at 128 px.
- `AchievementIcon` takes `code` and `tier` and builds the path. Locked state: the Comun icon in greyscale at 40 percent opacity.
- Missing files: Jackpot has only the Exclusiv icon (`speciale-jackpot-exclusiv.png`). Until the other five exist, lower Jackpot tiers show the Exclusiv image inside a frame in the tier colour.

### 26.5 Display

- Achievement card: icon at the current tier, title, tier name, current value, progress bar to the next tier ("3 din 5 pentru Rar"), the indicator sentence, date of the last tier. Tapping opens a sheet with all six tiers, reached ones lit, each with its threshold.
- Profile grid: 14 slots grouped by the five categories. Special trophies whose entry condition is not met show as "?" with the entry text.
- Counter in the profile header: trophies held out of 14, and the highest tier reached.
- Featured achievements: up to three, chosen by the clipper.
- Dashboard matrix (section 25.2): 14 columns, one per trophy; each cell shows the tier colour and tier initial, empty when not held. Column header: small icon and number of holders.
- Dashboard filters: "has trophy" and "tier at least".
- Rarity line per trophy and tier: share of clippers who reached it.

### 26.6 Demo data

The 12 seeded clippers get stored values that spread across all tiers, including one clipper with a Legendar and one with an Exclusiv, so every animation can be shown. Veteran and Founding Member use stored values, because the demo has no months of history. Two clippers sit one step below a new tier in the open campaign, so a single approved clip on stage triggers a tier change.

## 27. Points rules v1.7

This section replaces the points table in section 16 and every later mention of the same rules. Cash rules (threshold, cap on paid views) do not change: the cap removed here is only the cap on points.

### 27.1 What gives points

| Kind | Rule | When it is awarded |
|---|---|---|
| `views` | 1 point per 100 verified views. No cap. | Continuously, at every metrics reading, for as long as the clip keeps getting views |
| `first_pass` | +50 for a clip approved on the first try | At approval |
| `campaign_clip` | the campaign's `campaign_points`, once per clip that is approved and passes `min_views_threshold` | When the clip passes the threshold |
| `mission` | the mission's `reward_points` | When the clipper claims the finished mission |
| `streak_bonus` | daily bonus, section 27.3 | At 00:00 Romania time |
| `impact_bonus` | end of campaign bonus, section 27.4 | When the campaign ends |
| `violation` | -100 for a rejection on `banned` or `meaning` | At rejection |

Removed: the +100 for a clip made from the clipper's own prompt (`own_angle`). Removed: the cap of 5,000 view points per clip.

### 27.2 View points

At every metrics reading of a submission that is approved, posted and not fraud-flagged:
`due = floor(verified_views / 100)`; award `due - already_awarded` as a `views` event; store the running total on the submission.

A fraud-flagged submission earns no view points while flagged. If the flag is cleared by a human, the next reading awards everything that is due.

### 27.3 Streak bonus

A day counts as a posting day when the clipper has at least one approved clip posted on that calendar day, Europe/Bucharest. The streak is per clipper, across all campaigns, and breaks on the first day without a posted clip.

Settlement runs once a day at 00:00 Europe/Bucharest for the day that just ended:

1. `base` = the clipper's `views` points plus `first_pass` points earned during that day. Campaign points, mission points and penalties are not part of the base.
2. Streak length = consecutive posting days ending with that day.
3. Multiplier: 1.2 when the streak length is 3, 4, 5 or 6; 1.5 when it is 7 or more; otherwise 1.
4. Award `round(base * (multiplier - 1))` as one `streak_bonus` event dated that day.

So the first bonus arrives when the third consecutive posting day ends, and the 1.5 multiplier starts when the seventh consecutive posting day ends and stays for as long as the streak continues.

Idempotency: one settlement row per clipper per day; running the settlement twice changes nothing.

### 27.4 Impact bonus

Awarded once, when the campaign ends (`finalizeCampaign`). A clipper whose superfan score in that campaign is above the campaign median receives `round(0.25 * P)` as one `impact_bonus` event, where P is the clipper's points in that campaign from `views`, `first_pass` and `campaign_clip`. Final ranks are computed after this bonus.

### 27.5 Schema

```sql
alter table submissions add column view_points_awarded int not null default 0;
alter table point_events add column day date;            -- Bucharest calendar day of the event
alter table profiles
  add column streak_days int not null default 0,
  add column streak_last_day date;

create table daily_settlements (
  clipper_id uuid references profiles(id) on delete cascade,
  day date not null,
  base_points int not null,
  streak_length int not null,
  multiplier numeric not null,
  bonus_points int not null,
  created_at timestamptz default now(),
  primary key (clipper_id, day));
```

### 27.6 Where it runs

- `lib/points/rules.ts`: pure functions `viewPointsDue`, `streakMultiplier`, `impactBonus`, with unit tests.
- `lib/points/settle.ts`: `settleDay(day)` for all clippers. The worker calls it at 00:00 Europe/Bucharest.
- Group demo page: a button "Simuleaza miezul noptii" that runs `settleDay` for today, so the bonus can be shown on stage without waiting. It also writes the `clipper_events` rows, so the points fly into the XP bar.
- Seed: one clipper with a streak of 2 and one with a streak of 6, both with a posted clip today, so one settlement shows both the 1.2 and the 1.5 multiplier.

### 27.7 UI

- Clipper dashboard: the streak flame shows the current streak and the multiplier that applies tonight ("x1,2 la miezul noptii"). The points feed lists the bonus as "+84 Bonus de serie, ziua 3".
- Campaign page: a line for clippers above the median, "Esti peste media campaniei. La final primesti +25% la puncte."
- Rules page: the table in 27.1 in Romanian.
