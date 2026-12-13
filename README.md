# Clipescu

**Film once. Clippers take it everywhere.**

Clipescu is an in-house clipping platform for music labels and artists. A company uploads one long recording (an interview, a backstage session, a live show). AI cuts it into short vertical clips. Clippers, the people who post, pick a clip, edit it in their own style and post it on their own accounts. The company pays them by verified views, inside a fixed campaign budget.

Built in 24 hours at HACKSTAGE, Bucharest, 12 to 13 December 2026, track "Fans & Audience". Live at **[clipescu.ro](https://clipescu.ro)**.

![The clip library of a campaign: clips cut by AI, approved by the company](docs/readme/biblioteca.jpg)

## The problem

A label films hours of material and posts a handful of clips. The fans who would gladly post more have no approved material, no rules and no reward. Paid clipping agencies exist, but the label does not control what gets posted, and it pays for posts, not for results.

## How it works

1. **The company creates a campaign**: artist, song, budget, rate per 1,000 views, the rules a clip must follow.
2. **It uploads one recording.** The worker transcribes it, finds the good moments and cuts vertical clips with titles and captions. Measured by us: 10 clips from a 5-minute recording in under 2 minutes.
3. **The company approves** which clips go into the campaign library.
4. **A clipper takes a clip, asks for a collage, or films an original.** For a collage the clipper writes which moments they want ("the funny moments") and AI cuts and joins those pieces from the same recording, in 19 to 25 seconds in our tests. It never generates new images, sound or lines.
5. **The AI clip is only the starting point.** Each clip comes with and without captions and effects, so the clipper can edit it as professionally and as uniquely as they can, then upload their final version.
6. **Every upload is reviewed against 7 rules** (the right song, the `#ad` disclosure, banned words and images, and others). A rejected clip shows the reason, rule by rule.
7. **The clipper posts and gets paid by verified views**, never above the campaign budget. Points, levels, missions, 14 trophies and a live ranking keep clippers coming back.
8. **The audience joins from a phone.** At an event, a QR code puts anyone into the live ranking in 30 seconds, without an account. Guests play for points only; with an e-mail and a password the guest becomes a clipper and keeps the same points and rank.
9. **The company sees what works**: which moment, length, hour and city bring results for each artist. The same tips reach the clippers of that campaign.

![A campaign as a clipper sees it](docs/readme/campanie.jpg)

## What is real and what is simulated

| Real | Simulated in the demo |
| --- | --- |
| Transcription, moment detection and cutting (ffmpeg and the OpenAI API) | The artists (NOVA, Ilinca Dor, Radu K are fictional) |
| Collages on request, cut only from the campaign recording | Posting to TikTok, Reels and Shorts |
| The 7-rule review of every uploaded clip, including a check of the picture | View counts (a simulator moves them) |
| Accounts, roles and row level security on every table | Payments |
| Points, levels, missions, trophies, the live ranking and the big screen | |
| The campaign budget cap, enforced in the database | |
| The QR guest flow and the upgrade to a full account | |

The site shows a "DEMO" ribbon wherever numbers are simulated.

## Try it

- **Live:** [clipescu.ro](https://clipescu.ro)
- **As the audience, no account:** [clipescu.ro/join/NOVA1](https://clipescu.ro/join/NOVA1), then the big screen at [clipescu.ro/clasament/NOVA1?ecran=1](https://clipescu.ro/clasament/NOVA1?ecran=1)
- **Jury guide, 5 minutes:** [docs/juriu/ghid-juriu.md](docs/juriu/ghid-juriu.md)
- **Presentation (PDF, Romanian):** [docs/juriu/Clipescu-prezentare.pdf](docs/juriu/Clipescu-prezentare.pdf)
- **Video script:** [docs/juriu/scenariu-video.md](docs/juriu/scenariu-video.md)
- **How it was built with AI:** [docs/juriu/conversatie-ai.md](docs/juriu/conversatie-ai.md), an extract of the working conversation with Claude Code

Cutting and review run on the team's laptop during the hackathon. When it is off, the site says that processing is paused.

## How it is built

| Part | What it does |
| --- | --- |
| **Web app** (`app/`, `components/`, `lib/`) | Next.js 16 (App Router), React 19, TypeScript, Tailwind 4. Three areas: clipper, company, group admin, plus the public pages (ranking, big screen, QR join). |
| **Database** (`supabase/`) | Supabase Postgres with row level security on every table, 23 migrations, Auth with anonymous sign-in for QR guests, Storage for recordings and clips. Money rules (budget cap, guest posts) live in SQL so a client cannot bypass them. |
| **Worker** (`worker/`) | A Node process that takes jobs from a queue table: `transcribe`, `auto_clip`, `prompt_clip`, `review_submission`, `analyze_comments`. Uses ffmpeg for cutting and the OpenAI API for speech to text and text decisions. Resumable downloads, cached transcription pieces, a heartbeat the site reads. |
| **Points and money** (`lib/points/`) | Pure functions with unit tests: points per clip, levels, streaks, the budget split, the end-of-campaign bonus. |
| **Analytics** (`lib/analytics/`) | Per-artist recipes (moment, hook, length, hour), results per clip and per clipper, tips for clippers. |

101 unit tests (`npx tsx --test $(git ls-files '*.test.ts')`), TypeScript strict, ESLint clean.

UI copy is in Romanian, code and comments are in English. The product documents the build started from are in [docs/](docs/) (the shared PRD is `01-PRD-comun-Clipescu.md`).

# Running it locally

## 1. First run

Needs Node 22 or newer.

```powershell
npm install
```

```powershell
Copy-Item .env.example .env.local
```

Fill in `.env.local`. Required for the app: the three Supabase values, `NEXT_PUBLIC_APP_URL`, `DEMO_MODE`, `SIM_KEY`, `SEED_PASSWORD`.

## 2. Database: migration and seed

**Already done on the shared project on 12 December** (migration, seed, auth settings, passwords). Do not run it again there. The steps below are for a new project.

In the Supabase dashboard, first:

- Authentication > Sign In / Providers: turn **Confirm email** off, turn **Anonymous sign-ins** on (QR guests).
- Authentication > Rate Limits: raise **anonymous sign-ins**. The default is 30 per hour per IP, and a whole audience on one wifi shares one IP.
- Storage > Settings: the global file size limit must be at least 500 MB for source videos. The free plan stops at 50 MB.

Then:

```powershell
supabase login
```

```powershell
supabase link --project-ref YOUR_PROJECT_REF
```

```powershell
supabase db push --include-seed
```

```powershell
npm run seed:passwords
```

The last command sets `SEED_PASSWORD` on all seeded accounts. Without it nobody can sign in.

The project is in another Supabase account than the CLI? Skip `login` and `link`, and pass the connection string from the dashboard (Connect > Session pooler):

```powershell
supabase db push --include-seed --db-url "YOUR_CONNECTION_STRING"
```

No CLI? Paste `supabase/migrations/20261212000000_init.sql`, then `supabase/seed.sql`, in the dashboard SQL editor and run them in that order.

Later edits to `seed.sql` are NOT applied by `db push --include-seed`: the CLI loads the file once per project and then only updates its hash. Paste the file in the SQL editor instead (it adds new rows and leaves existing ones alone), then run `npm run seed:passwords` again if you added accounts.

Seeded accounts: `grup@clipescu.test` (group admin), `label@clipescu.test` and `festival@clipescu.test` (companies), `clipper1@clipescu.test` to `clipper12@clipescu.test`.

`types/database.ts` is generated. If the schema ever changes (both builders agree first): add a new migration file, push it, then `npm run types`. The CLI reads the account from `SUPABASE_ACCESS_TOKEN` in the shell; it does not read `.env.local`.

## 3. The app

```powershell
npm run dev
```

Open http://localhost:3000. Before a merge slot: `npm run typecheck`, `npm run lint`, `npm run build`.

## 4. The worker

Cuts the clips. It runs on Petru's laptop, not on Hostinger:

```powershell
npm run worker
```

- Needs ffmpeg in PATH, `OPENAI_API_KEY` and the service role key in `.env.local`.
- **Run only one.** It takes back every job left `running`, so a second worker would repeat the work of the first; it refuses to start. Restart it after a change in `worker/` or `lib/`. Stopping it at any moment is safe: the next start continues with the clips that are not finished.
- It handles all five job types. `prompt_clip` and `review_submission` go first, because a clipper waits for them.
- Sources are at most 50 MB (the file limit of the Supabase free plan), at least 15 seconds, with speech.
- Finished clips are in the public bucket `clips`: `{campaign_id}/{clip_id}/clean.mp4`, `captioned.mp4`, `thumbnail.jpg`. The last four sources stay cached in the temp folder `clipescu-sources`.
- New clips wait for approval with status `ready`. A `draft` campaign moves to `library_review`; a live one stays live.

**All AI runs on the OpenAI API** (decided 12 December, replaces the Claude subscription, so people outside the team can start jobs). `askJson` in `lib/ai/llm.ts` calls `gpt-6.2-sol` with a strict JSON schema and checks the answer with zod again; speech to text is `whisper-1`.

- The key stays in `.env.local` on the laptop. Nothing on Hostinger calls OpenAI: queue a job.
- `LLM_MODEL` may name another `gpt-` model. Any other name is ignored.
- Measured: about 1 cent for a requested clip, 2 to 3 cents to pick the clips of a 5 minute video, under 1 cent for a review, plus $0.006 per minute of audio.

## 5. Deploy on Hostinger

Node.js web app from this GitHub repository, branch `main`, Node 22, build `npm run build`, start `npm start`. Set the variables from `.env.example` in the panel, without the ones marked "local only", with `NEXT_PUBLIC_APP_URL=https://clipescu.ro`. Rebuild after changing any variable.

## Notes for developers

**Supabase clients.** `lib/supabase/client.ts` in Client Components, `server.ts` in Server Components and actions (both run as the user, RLS applies), `admin.ts` for the service role. `admin.ts` skips RLS, so check the caller's role before using it.

**`proxy.ts` is `middleware.ts`.** Next.js 16 renamed it. It refreshes the session and guards `/companie`, `/grup`, `/panou`, `/recompense`. After a login, send the user to `homeForRole(role)` from `lib/supabase/roles.ts`.

**What RLS does not let a clipper do** (use a server action with the admin client):

- Read `jobs`. They can insert one, but `.insert(...).select()` fails. Watch the `library_clips` or `submissions` row instead.
- Read `source_videos`. Take `source_video_id` from an approved library clip of the campaign.
- Update a submission (contest, "Am postat") or write `point_events`, `submission_metrics` or `scores`. This includes the 0-view metrics row of a QR guest: only the anonymous sign-in runs in the browser, the rest is a server action.
- Queue jobs other than `prompt_clip` and `review_submission`. Companies can queue any type.
- Read other people's `profiles`. Companies cannot either: names of applicants without `clipper_stats` come from the admin client.
- Count things that belong to others. These reads return nothing, WITHOUT an error: the number of clippers in a campaign, the best submission on the public leaderboard, recent clips on a public clipper profile, an applicant's approval rate at other companies. Read them on the server with the admin client and return only the fields you show. Videos from the `submissions` bucket also need `createSignedUrl`.
- Join a campaign with `requires_approval` as `accepted`. Insert `status: 'requested'`. Requests and uploads need an accepted membership.

**Storage paths** (the policies depend on them): `sources/{campaign_id}/{file}`, `submissions/{campaign_id}/{clipper_id}/{file}`, `covers/{company_id}/{file}`. Files in the public buckets `clips` and `covers` are read with `getPublicUrl`. Upload videos from the browser straight to Storage, never through a server action (1 MB limit).

**Guests** sign in from the browser (`client.ts`), not from a server action, otherwise they all count against the server's IP.

**Design.** Outfit everywhere. Colors are the contract's: `bg-bg`, `bg-surface`, `text-muted`, `bg-primary text-on-primary`. `muted` is a text color here, so after `npx shadcn add` replace `bg-muted` and `bg-accent` by hand. The motif is the cut:

- `<Card asChild interactive><Link href="…">…</Link></Card>`: tilt, light and crop marks on a card that is a link. `VideoCard` and `EmptyState` have the marks built in.
- `<StatTile value={1234} />` and `<CountUp value={1234} />` count up. `<StatusBadge status="approved" />` has the Romanian labels.
- `.skeleton` for a clip being generated, `.cut-line` for a title revealed by the blade.
- Timings only from `lib/motion/presets.ts`.
- `components/cinematic/FilmStage`: the 3D film on the home page.
