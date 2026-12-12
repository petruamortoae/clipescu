# Clipescu: PRD 03, clipper side and public pages

Owner: Alex, building with ChatGPT. Read together with `01-PRD-comun-Clipescu.md`, which is the contract and wins in any conflict.

Your area: `app/(marketing)`, `app/(auth)`, `app/(clipper)`, `app/join`, `app/clasament`, `app/api/sim`, `lib/points`, `lib/missions`, `lib/sim`.

You never edit Petru's folders. You talk to his side only through the rows and functions in section 21 of the shared PRD.

Important: your half must work even when Petru's worker is not running. Use seed data for library clips, and build a fallback (A2.6) so the stage demo does not depend on one laptop process.

---

## What you deliver

1. The public landing page and the rules page.
2. Login and sign-up.
3. The campaign marketplace and the campaign page (library, prompt request, download, upload).
4. The clipper dashboard: my clips, points, level, missions, earnings, rewards.
5. The points and missions engine.
6. The public leaderboard with big screen mode, the QR guest join, and the demo view simulator.

## Phases

### Phase A1, hour 1 to 4: auth, marketplace, campaign page (read side)

Requirements:
- A1.1 `/login` and `/inregistrare` with Supabase Auth email and password. Sign-up asks for display name, creates the `profiles` row with role `clipper`. Errors shown in Romanian under the field.
- A1.2 `/campanii`: grid of live campaigns. Card shows cover, company name, artist and track, rate "10 lei la 1.000 de vizualizari", budget left as a progress bar, number of clippers, top reward, days left. Filters: company, minimum rate, has reward.
- A1.3 `/campanii/[id]`: header with the same data, tabs "Clipuri", "Reguli", "Clasament", "Clipurile mele".
- A1.4 Tab "Clipuri": grid of `library_clips` with status `approved`. Each card plays the clip on tap, shows title and hook, and has buttons "Descarca cu subtitrari" and "Descarca fara subtitrari".
- A1.5 Button "Intra in campanie" inserts `campaign_members`. Download and upload buttons are disabled until the clipper has joined.
- A1.6 Tab "Reguli": the seven clip rules and the payable view rules from the shared PRD, in plain Romanian, plus this campaign's numbers (threshold, cap, daily cap).

Empty states: no live campaigns, "Nicio campanie activa acum. Revino in curand." No approved clips yet, "Biblioteca se pregateste."

Definition of done: a new clipper can sign up, see both seeded campaigns, join `NOVA1`, play a clip and download both versions on a phone.

Test checklist: page works at 390 px width; logged out users can browse but are sent to login when they press "Intra in campanie"; a company user is redirected away from `/campanii/[id]` actions.

### Phase A2, hour 4 to 8: prompt request and submission upload

Requirements:
- A2.1 On tab "Clipuri", a box "Vrei un clip doar al tau?" with a textarea (placeholder "De exemplu: doar momentele amuzante") and a button "Genereaza clipul meu".
- A2.2 On submit, insert the `library_clips` row and the `prompt_clip` job exactly as in section 21 of the shared PRD. Show a card in state "Se genereaza" and subscribe to realtime on that row.
- A2.3 When status becomes `approved`, the card turns into a normal clip card with a badge "Unghiul tau". When `failed`, show `pick_reason` and let the clipper try another prompt.
- A2.4 Limit: 3 prompt requests per clipper per campaign per day. Message when reached: "Ai folosit cele 3 cereri de azi."
- A2.5 Upload flow, tab "Clipurile mele": button "Incarca versiunea finala". Form: video file, caption textarea (helper text shows what the caption must contain: artist, track, `#ad`), platform select, optional "Porneste de la" select listing the library clips the clipper downloaded. On submit upload to bucket `submissions`, insert `submissions` and the `review_submission` job.
- A2.6 Fallback when the worker is down: if a job stays `queued` for more than 60 seconds, the UI shows "Verificarea dureaza mai mult decat de obicei" and keeps waiting. Do not fake a verdict.
- A2.7 Enforce the daily cap on the server before the insert. Message: "Ai atins limita de 3 clipuri pe zi la aceasta campanie. Calitate, nu cantitate."
- A2.8 Each submission card shows status with the shared badge colors. `rejected` shows `verdict_reason` and the rule table from `verdict`, plus a button "Contest decizia" that sets `appealed = true` and `status = 'human_review'`.
- A2.9 `approved` shows a field "Linkul postarii" and a button "Am postat". Saving sets `post_url`, `status = 'posted'`, `posted_at = now()`.

Definition of done: with Petru's worker running, a prompt request returns a clip, and an uploaded file gets a verdict, all without a page refresh.

Test checklist: fourth upload in a day is blocked; a rejected clip can be contested and its status badge changes; captions with Romanian diacritics save correctly.

### Phase A3, hour 8 to 11: points, levels, missions, clipper dashboard

First task of this phase, before anything else: the analytics data generator (A4.4b and A4.4c below). It must be merged at the hour 11 slot, because Petru builds the analytics pages on top of it from hour 11. Budget 45 minutes for it.

Requirements:
- A3.1 `lib/points/rules.ts`: pure function `computePoints(input)` with the table in section 16 of the shared PRD. Unit tests for it.
- A3.2 `lib/points/hooks.ts` `onSubmissionReviewed(submissionId)`: on `approved` with `first_pass`, insert `first_pass` +50; if the submission's library clip has `origin 'prompt'` and `requested_by` equals the clipper, insert `own_angle` +100; on `rejected` with a failed `banned` or `meaning` rule, insert `violation` -100. Idempotent: never insert the same kind twice for one submission. Then call `recomputeStats` and `updateMissions`.
- A3.3 `lib/points/stats.ts` `recomputeStats(clipperId, campaignId)`: sum latest metrics per submission, apply payable view rules, compute earnings, view points, streak multiplier, impact bonus, total points, level, and average score from `scores`; upsert `clipper_stats`.
- A3.4 `lib/missions/update.ts` `updateMissions(clipperId, campaignId)` for the five seeded mission codes: `first_clip` (1 approved), `own_angle` (1 approved prompt clip), `three_week` (3 approved in 7 days), `ten_k` (one clip above 10000 views), `top_ten` (rank 10 or better). On completion set `completed_at` and insert a point event with the mission's `reward_points`.
- A3.5 `/panou`: tiles for total points, level with progress to the next level, earnings with the label "Simulat", verified views. Sections: active missions with progress bars, my clips across campaigns, recent point events as a feed ("+50 Clip aprobat din prima").
- A3.6 `/recompense`: reward cards with required level and point cost. A reward the clipper qualifies for has an active button "Revendica" that inserts `reward_claims`. Above the grid, one line: "Banii sunt plata ta. Recompensele sunt bonusul pentru clipuri bune."

Definition of done: approving a seeded submission by hand in the database (or through Petru's queue) adds the right points, moves the mission bar and updates the level, with no refresh on `/panou`.

Test checklist: unit tests pass; approving the same submission twice does not double the points; a clipper with zero activity sees friendly empty states.

### Phase A4, hour 11 to 14: leaderboard, QR join, simulator

Requirements:
- A4.1 `/clasament/[code]`: public, no login. Two tabs: "Top clipperi" (rank, name, level, verified views, points, superfan score) and "Clipul saptamanii" (the submission with the highest score, with its video). Subscribes to realtime on `clipper_stats` filtered by campaign and animates rank changes.
- A4.2 Big screen mode at `/clasament/[code]?ecran=1`: full screen, large type, top 10, and a QR code on the right that points to `NEXT_PUBLIC_APP_URL/join/[code]`. Use the `qrcode.react` package.
- A4.3 `/join/[code]`: mobile only layout. Step 1 nickname (2 to 20 characters). Step 2 anonymous sign-in, create profile with `is_guest = true`, join the campaign. Step 3 pick one of the approved library clips and watch it. Step 4 button "Am postat" inserts a submission with `status 'posted'`, `is_simulated = true`, `first_pass = true`, `library_clip_id` set, no file, and a first metrics row with 0 views. Step 5 a personal screen showing the guest's rank, views and points updating live, with a link to the leaderboard.
- A4.4 `/api/sim/tick` (POST, allowed for a group_admin session or a request with header `x-sim-key` equal to the env variable `SIM_KEY`): only works when `DEMO_MODE=true`. For every `posted` submission with `is_simulated = true` in live campaigns, insert a new metrics row: views grow by a random 300 to 2500, likes about 6 percent, comments about 0.6 percent, shares about 0.8 percent, saves about 1 percent of the new views. Then `recomputeStats` and `computeScoreForSubmission` for each. One call must finish in under 2 seconds for 40 submissions.
- A4.4b Analytics data (section 22 of the shared PRD): `lib/sim/personas.ts` holds the three artist personas from section 22.6 as typed constants and exports `drawMetrics(persona, clipAttributes, views)` which returns the v1.1 metric fields (avg_watch_s, completion_rate, skip_rate, sends, profile_visits, follows, sound_clicks) and `drawAudience(persona)` which returns age, gender, cities, traffic and a retention curve. The tick uses them, so live numbers follow the same patterns as the seed.
- A4.4c `supabase/seed-analytics.ts`: a script run with `npx tsx` that creates the three artist campaigns, 40 submissions each with attributes spread across all moment types, hook types, length buckets, platforms and hours, their metrics, audience rows, results and 150 comments per artist, then recomputes stats and scores. At least 5 clips per group for the groups the demo talks about; leave one group per artist under 5 on purpose, to show the "Date insuficiente" rule.
- A4.5 The big screen page, when opened with `?ecran=1&sim=1` by a group admin, calls the tick every 2 seconds. This is the stage setup: one browser tab drives the simulation.

Definition of done: three phones scan the QR, enter a nickname, press "Am postat", and all three names appear on the big screen and climb within 10 seconds.

Test checklist: two guests with the same nickname both work; a guest who reloads keeps the same identity; the tick does nothing when `DEMO_MODE` is false; the leaderboard is readable from 5 metres.

### Phase A5, hour 14 onward: landing page, rules page, then joint phases

Requirements:
- A5.1 Landing page at `/` with the ten sections listed in section 7 of the shared PRD, in that order, with real numbers from the database in the strip and real campaign cards.
- A5.2 `/regulament` with the full rules in Romanian: clip rules, payable views, fraud checks, points table, levels, the quality principle and the daily cap.
- A5.3 Page title, meta description and Open Graph image for `/`.
- A5.4 `not-found` and `error` pages in Romanian.

Definition of done: a person who has never heard of Clipescu understands in 10 seconds on a phone what it is, what they earn and how to start.

Then join phases J1, J2, J3 from the shared PRD.

### Optional, only if ahead of schedule: clip insight for clippers

- A5.5 On each posted clip in `/panou`, a small card "De ce a mers" or "De ce nu a mers" with completion rate, skip rate and share rate against the campaign median, and one sentence of advice. This supports the quality principle: the clipper learns what to do better.

## If you run out of time, cut in this order

1. Marketplace filters (A1.2).
2. Rewards claiming (keep the page read-only).
3. "Clipul saptamanii" tab.
4. Landing sections 3 and 7.

Never cut: campaign page with prompt request, upload with verdict display, points, leaderboard with QR join, simulator, the analytics seed generator (A4.4b and A4.4c). Petru's analytics pages are empty without it.

## Things to prepare before the event (no code)

- Final Romanian copy for the landing page and the rules page, in a text file.
- Rough sketches of the campaign page, the clipper dashboard and the big screen leaderboard.
- Three phones to test the QR flow.
- A list of 12 Romanian display names for seeded clippers.

## Kickoff prompt for ChatGPT

Paste at hour 1, after phase S0 is done, with both PRD files attached:

```
You are building my half of Clipescu during a 24-hour hackathon. Read 01-PRD-comun-Clipescu.md (the contract) and 03-PRD-Alex-clipper-si-public.md (my phases). The repo, schema, shared components and types already exist. Do not change files outside app/(marketing), app/(auth), app/(clipper), app/join, app/clasament, app/api/sim, lib/points, lib/missions, lib/sim. Do not change the schema. Use only the shared components and the design tokens from the contract. UI copy is Romanian, code is English. Start with Phase A1 only. Before writing code, list the files you will create and the order. After each phase, stop and give me the manual test checklist to run.
```

## v1.2 additions for your half (see section 23 of the shared PRD)

- A1.7 Marketplace card and campaign header show `campaign_points`. Campaigns with `requires_approval` show the button "Aplica la campanie" and the locked state from section 23.4.
- A3.8 `lib/points`: add the `campaign_clip` event from section 23.2.
- A3.9 `lib/achievements/award.ts` with `checkAchievements`, the ten achievements from section 23.3, and the shared `AchievementIcon` and `AchievementRow` components. Merge the components at the hour 8 slot so Petru can import them.
- A3.10 `/panou/profil` (also public at `/clipper/[id]`): avatar initials, level, superfan score, all ten achievements in a grid (locked ones greyed with the objective as tooltip), recent clips.
- A3.11 Leaderboard rows show the first three achievements of each clipper.
- A3.12 Seed: give the 12 demo clippers different achievement sets and create 5 pending applications on `RADU1`.
- Motion: write `lib/motion/presets.ts` at hour 1 and apply the table from section 23.5. The achievement unlock overlay and the leaderboard rank animation are the two that the jury will see on the big screen, so do those first.

If time runs out: keep achievement unlock, points count-up and leaderboard movement. Drop page transitions and hover effects.

## v1.4 additions for your half (see section 24 of the shared PRD)

- A4.4d Extend `lib/sim/personas.ts` and `supabase/seed-analytics.ts` as in section 24.6: 8 cities per artist, a pool of 60 fictional commenter handles per artist with a steep distribution, `author_handle` and `comment_likes` on every comment sample.
- This is part of the analytics data generator and has the same deadline: merged at the hour 11 slot.

## v1.5 additions for your half (see section 25 of the shared PRD)

- A3.13 `scripts/import-achievements.ts` and the generic rule engine in `lib/achievements` (section 25.1), including `getAchievementProgress` and rarity. Put the spreadsheet at `docs/achievements.xlsx` and the icon files in `public/achievements/`.
- A3.14 Shared components, merged as early as possible because the other half builds on them: `AchievementIcon` (custom icon with lucide fallback, tier colour, locked state, progress ring), `AchievementRow`, `AchievementCard`, `AchievementGrid`, `LevelRing`, `XpBar`, `ClipperCard`.
- A3.15 The clipper profile from section 25.3 at `/clipper/[id]` and `/panou/profil`. The visual design is yours.
- A3.16 The event queue: write `clipper_events` from `onSubmissionReviewed`, `recomputeStats`, `updateMissions`, `checkAchievements` and the application acceptance; a client provider that plays unseen events in order and marks them seen.
- A3.17 Every row of the table in section 25.4. Do them in this order: XP bar with flying points, achievement unlock sequence, level up, mission claim, leaderboard rank toasts, achievement grid interactions, then the rest.
- Seed: demo clippers get varied achievement sets and a few unseen events, so the first login on stage plays an unlock.

If time runs out, keep: XP bar, achievement unlock, level up, the profile grid with progress rings. Drop sound, vibration, tilt and ripple first.

## v1.6 additions for your half (see section 26 of the shared PRD)

This replaces A3.9 and A3.13.

- A3.18 `scripts/build-icons.ts`: converts the 79 PNG files from `docs/Iconite trofee/Iconite/` to WebP in `public/achievements/` at 512 px and 128 px. Run it once and commit the output.
- A3.19 `scripts/import-achievements.ts`: reads sheet "Catalog" of `docs/Clipescu-Trofee.xlsx` and fills `achievements`, with the fallback table from section 26.2.
- A3.20 Engine in `lib/achievements`: one function per metric in section 26.2, the entry conditions for the four special trophies, the never-go-down rule, tier change events, `finalizeCampaign`, and `getAchievementProgress` returning value, tier, next threshold and percent.
- A3.21 `AchievementIcon` with `code` and `tier`, the three animated treatments from section 26.3 for Epic, Legendar and Exclusiv, static everywhere the catalogue says static, and the Jackpot fallback from section 26.4.
- A3.22 Achievement card, the six-tier sheet, the 14-slot profile grid, tier colours as Tailwind tokens.
- A3.23 Unlock behaviour per tier as in section 26.3. The long sequence exists only for Epic and above.
- Seed as in section 26.6.

Order: icons build, import, engine for the five simplest metrics (Primul Cut, Din Prima, Multi-Artist, Fan Adevarat, Da mai departe), the icon component and the profile grid. Then competition trophies with `finalizeCampaign`. Special trophies last; for the demo their values can come from the seed.

## v1.7: points rules changed

Section 27 of the shared PRD replaces requirements A3.1 to A3.3 where they differ: no cap on view points, no `own_angle` bonus, `settleDay` at 00:00 Europe/Bucharest, impact bonus inside `finalizeCampaign`, and the button "Simuleaza miezul noptii".
