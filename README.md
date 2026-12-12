# Clipescu

In-house clipping platform, built for HACKSTAGE (12 to 13 December 2026). The contract is [docs/01-PRD-comun-Clipescu.md](docs/01-PRD-comun-Clipescu.md). Petru builds from PRD 02, Alex from PRD 03.

Next.js 16 (App Router), TypeScript, Tailwind 4, Supabase. Production: Hostinger, `clipescu.ro`.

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

- Needs ffmpeg in PATH, `OPENAI_API_KEY` and the service role key in `.env.local`, and Claude Code signed in (`claude` once in a terminal).
- **Run only one.** It takes back every job left `running`, so a second worker would repeat the work of the first; it refuses to start. Restart it after a change in `worker/` or `lib/`. Stopping it at any moment is safe: the next start continues with the clips that are not finished.
- It handles all five job types. `prompt_clip` and `review_submission` go first, because a clipper waits for them.
- Sources are at most 50 MB (the file limit of the Supabase free plan), at least 15 seconds, with speech.
- Finished clips are in the public bucket `clips`: `{campaign_id}/{clip_id}/clean.mp4`, `captioned.mp4`, `thumbnail.jpg`. The last four sources stay cached in the temp folder `clipescu-sources`.
- New clips wait for approval with status `ready`. A `draft` campaign moves to `library_review`; a live one stays live.

**Claude runs on the local subscription, not on an API key** (decided 12 December, replaces the API call described in PRD 02). `askJson` in `lib/ai/llm.ts` starts Claude Code in print mode, with the prompt on stdin, roughly:

```powershell
claude -p --output-format json --json-schema "SCHEMA" --model claude-sonnet-5-5 --tools "" --strict-mcp-config --no-session-persistence
```

- The validated answer is in `structured_output`. Still check it with zod.
- Remove `ANTHROPIC_API_KEY` from the child process environment, otherwise it wins over the subscription. Do not use `--bare`, it ignores the login.
- Start it from an empty folder, so it does not load this project's instructions.
- It works only on the laptop that is signed in. Nothing on Hostinger may call Claude: queue a job.
- Anthropic's terms ask for an API key when a product's own users trigger the calls (https://code.claude.com/docs/en/legal-and-compliance). Use the subscription for work the team starts itself, and settle this before opening AI jobs to the public.

Speech to text is separate: the Claude subscription does not transcribe audio.

## 5. Deploy on Hostinger

Node.js web app from this GitHub repository, branch `main`, Node 22, build `npm run build`, start `npm start`. Set the variables from `.env.example` in the panel, without the ones marked "local only", with `NEXT_PUBLIC_APP_URL=https://clipescu.ro`. Rebuild after changing any variable.

## Things both builders need to know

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
