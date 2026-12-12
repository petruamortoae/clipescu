# Clipescu: PRD 02, company side and AI pipeline

Owner: Petru, building with Claude. Read together with `01-PRD-comun-Clipescu.md`, which is the contract and wins in any conflict.

Your area: `app/(company)/companie`, `app/(group)/grup`, `worker/`, `lib/ai`, `lib/video`, `lib/review`, `lib/score`. You also drive the shared foundation in hour 0 to 1.

Your area also includes `lib/analytics`.

You never edit Alex's folders. You talk to his side only through the rows and functions in section 21 of the shared PRD.

---

## What you deliver

1. The worker: a Node process that runs jobs (transcribe, auto clip, prompt clip, review, comments).
2. The company dashboard: upload, library approval, campaign settings, review queue, superfan score.
3. The group dashboard: all campaigns, jobs monitor, demo controls.
4. The score function.
5. Analytics: the compare page, the artist page and the clip drawer (section 22 of the shared PRD).

## Worker design

`worker/index.ts`, started with `npx tsx worker/index.ts`. Uses the service role key.

Loop: every 2 seconds select the oldest job with `status = 'queued'`, set `running` and `started_at`, run the handler, set `done` or `failed` with `error`. One job at a time. A job that throws never crashes the loop.

Tools: `ffmpeg` and `ffprobe` from `FFMPEG_PATH`, called with `child_process.spawn`. Files are downloaded from Supabase Storage to a temp folder, processed, uploaded back, then deleted.

LLM wrapper `lib/ai/llm.ts`: one function `askJson<T>(system, user, schema)` that calls the Anthropic Messages API with `LLM_MODEL`, asks for JSON only, validates with `zod`, retries once on invalid JSON.

Speech to text wrapper `lib/ai/transcribe.ts`: sends an audio file (extracted with ffmpeg to mono 16 kHz mp3) to the OpenAI transcription endpoint with `TRANSCRIBE_MODEL`, asks for word and segment timestamps, returns `{segments, words}`. Check the current API docs at kickoff for the exact parameter names. Files above the API size limit are split into 10 minute chunks and offsets are added back.

## Phases

### Phase P1, hour 1 to 4: upload, transcribe, auto clip

Requirements:
- P1.1 `/companie/campanii/[id]/material`: a company user uploads one video to bucket `sources`. On success insert `source_videos` (`uploaded`) and a `transcribe` job.
- P1.2 `transcribe` handler: extract audio, transcribe, save `transcript`, set duration, set `transcribed`, insert an `auto_clip` job.
- P1.3 `auto_clip` handler: send the segment list (start, end, text) to the LLM with this task: pick 10 moments, each 15 to 45 seconds, each a complete thought that starts and ends on a sentence boundary, varied in tone (funny, emotional, quotable, about the track). Return `[{start_s, end_s, title, hook_text, pick_reason}]`. Validate that ranges are inside the video and do not overlap by more than 50 percent.
- P1.4 For each moment insert `library_clips` (`origin 'auto'`, `processing`) and render it (P1.5), then set `ready`.
- P1.5 `lib/video/render.ts` `renderClip({sourcePath, start, end, words, hookText})` produces three files: clean vertical mp4, captioned vertical mp4, jpg thumbnail. Vertical means 1080 by 1920, center crop of the source scaled to height. Captions: generate an `.ass` subtitle file from the word timestamps, 3 to 4 words per line, bold, white with black outline, lower third, and burn with the ffmpeg `subtitles` filter. Hook text is drawn at the top for the first 2 seconds with `drawtext`.
- P1.6 Set `source_videos.status = 'ready'` and `campaigns.status = 'library_review'` when all clips are ready.
- P1.7 The material page shows live progress from realtime: "Transcriere", "Aleg momentele", "Tai clipurile 4 din 10".

Empty state: "Incarca primul material al campaniei." Error state: a failed job shows the error text and a "Reincearca" button that inserts the job again.

Definition of done: uploading a 5 to 8 minute video produces 10 playable vertical clips with readable captions in under 6 minutes, with no manual step.

Test checklist: clips start and end on sentence boundaries; captions are in sync within half a second; Romanian diacritics render in captions; a 30 second source video does not crash the job.

### Phase P2, hour 4 to 8: library approval and prompt clips

Requirements:
- P2.1 `/companie/campanii/[id]/biblioteca`: grid of clips with player, title, hook, pick reason. Buttons "Aproba" and "Ascunde" per clip, and "Aproba toate".
- P2.2 When at least one clip is approved the company can press "Lanseaza campania", which sets `campaigns.status = 'live'`.
- P2.3 `prompt_clip` handler: load the row, load the source transcript, ask the LLM for a collage of the moments that match the clipper's prompt (2 to 5 pieces of the source, one when everything is in one place), 15 to 45 seconds together, and that does not overlap an existing approved clip by more than 80 percent. Render with P1.5. Set `status 'approved'`, fill title, hook and `pick_reason`. If nothing matches, set `failed` and put a short Romanian explanation in `pick_reason`.
- P2.4 Target time for a prompt clip: under 25 seconds from job insert to `approved`, because this runs live on stage. The transcript is already stored, so only one LLM call and one render happen.

Definition of done: Alex's page can insert a prompt request and sees the finished clip appear without a refresh.

Test checklist: three different prompts give three different moments; a nonsense prompt fails cleanly with a message; two requests in a row queue and both finish.

### Phase P3, hour 8 to 11: AI review

Requirements:
- P3.1 `review_submission` handler implements the seven rule codes from section 16 of the shared PRD, in this order: `format` (ffprobe), `credits` and `ad_label` (caption string checks), `from_material` (transcribe the upload, compare with the source transcript: at least 60 percent of the clip's words must appear in order inside the source), `duplicate` (matched time range against the clipper's approved clips), then one LLM call for `meaning` and `banned` that returns `{meaning: pass|fail|unsure, banned: pass|fail|unsure, detail}`.
- P3.2 Write `verdict` as an array of `{rule, pass, detail}`. `verdict_reason` is one Romanian sentence a clipper can act on, with the second mark when relevant, for example "Clipul are 72 de secunde. Limita este 60."
- P3.3 Outcome mapping exactly as in the shared PRD. Set `first_pass = true` only if this submission was never rejected before.
- P3.4 After writing the verdict call `onSubmissionReviewed(submissionId)`.
- P3.5 `/companie/verificare`: the human review queue. Lists submissions in `human_review` and those with `appealed = true`. Each shows the video, caption, verdict table, and buttons "Aproba" and "Respinge" with a required reason on reject. Resolving calls `onSubmissionReviewed` again.
- P3.6 Target time for a review: under 30 seconds.

Definition of done: a correct clip is approved, a 70 second clip is rejected with the right reason, a clip without `#ad` is rejected with the right reason, and an appealed clip appears in the queue.

Test checklist: prepare four test files before the event (correct, too long, missing tag in caption, unrelated video) and run all four.

### Phase P4, hour 11 to 14: superfan score and analytics

Read section 22 of the shared PRD first. It defines every metric, screen and demo target.

Dependency: the analytics seed data comes from Alex's generator, merged at the hour 11 slot. If it is late, build P4.1, P4.2 and P4.10 first and start the analytics pages when the data lands.

Requirements:
- P4.1 `lib/score/score.ts`: pure function `computeScore(input)` with the formula in section 16 of the shared PRD. Unit tests for it.
- P4.2 `computeScoreForSubmission(submissionId)` loads data, calls the pure function, upserts `scores`.
- P4.3 Attributes: the `auto_clip` and `prompt_clip` handlers also return `moment_type` and `hook_type` from the same LLM call and save them on `library_clips`. The review handler copies them to the submission and sets `length_s`.
- P4.4 `lib/analytics/aggregate.ts`: one function `getArtistAnalytics(artistSlug)` that returns everything the artist page needs in one object: tiles, by moment type, by hook type, by length bucket, by platform and hour block, audience, funnel, top and bottom clips. It applies the fewer-than-5 rule from section 22.5. Aggregation runs in SQL (one view or a few grouped queries), not in the browser.
- P4.5 `/companie/artisti/[slug]`: the ten blocks from section 22.4 B, in that order.
- P4.6 `/companie/analytics`: the compare page from section 22.4 A.
- P4.7 Clip detail drawer from section 22.4 C, opened from any clip row on the artist page and on the campaign score page.
- P4.8 Brief generator: one LLM call per artist that receives the aggregates as JSON and returns five Romanian bullet points plus the one-line summary used on the compare page. It is told to use only groups with 5 or more clips. Result cached in `artist_insights`; button "Regenereaza".
- P4.9 `analyze_comments` handler: classifies new `comment_samples` (sentiment, mentions_artist, quotes_lyrics), 50 per LLM call. Comment themes for block 9 come from one LLM call per artist, cached with the brief.
- P4.10 `/companie/campanii/[id]/scor`: tiles (verified views, estimated result lift with the campaign's `result_label`, spend, cost per 1,000 views, average score), the daily results chart with the baseline as a dashed line and the label "Cresterea este masurata pe campanie. Impartirea pe clipuri este o estimare.", the table of clips with fraud badges, the table of clippers by superfan score.
- P4.11 `/companie`: list of the company's campaigns with status and spend against budget, link to each artist page. Campaign create form with the fields from the schema; keep it plain.

Definition of done: section 22.7 of the shared PRD, plus the campaign score page for `NOVA1` showing the chart and both tables.

Test checklist: open all three artist pages and say out loud, from the screen alone, what each artist should post next; if you cannot, the page is not done. Check one group with fewer than 5 clips. Check the pages on a laptop at 1280 px, since that is what the jury sees.

This phase is the largest in your half. If hour 14 arrives and it is not finished, finish blocks 1, 2, 3, 6 and 10 of the artist page and the compare page, and leave the rest.

### Phase P5, hour 14 onward: group dashboard (minimal), then joint phases

Requirements:
- P5.1 `/grup`: tiles across all companies and a table of all campaigns.
- P5.2 `/grup/jobs`: last 50 jobs with type, status, duration, error, and a "Reincearca" button.
- P5.3 `/grup/demo`: buttons "Porneste simulatorul" and "Opreste", which call Alex's `/api/sim/tick` on an interval, and "Reseteaza datele demo".

Creating companies and company users from the browser is cut from the demo. Seeded companies are enough.

Definition of done: a group admin sees the demo companies and can restart a failed job from the browser.

Then join phases J1, J2, J3 from the shared PRD.

## If you run out of time, cut in this order

1. Artist page blocks 5 (platform and hour), 7 (funnel), 8 (top and bottom).
2. Clip detail drawer.
3. Hook text overlay on clips.
4. `meaning` and `banned` LLM check (keep the five deterministic rules).
5. Campaign create form (use seeded campaigns only).

Never cut: auto clip, prompt clip, review with reasons, the compare page, and artist page blocks 1, 2, 3, 6, 10.

## Things to prepare before the event (no code)

- The demo source video, 5 to 8 minutes, with clear speech, checked for rights with the organiser.
- The four review test files.
- Three prompts that give good clips from that video.
- API keys created and tested with a one-line curl each.
- ffmpeg installed and on the path, with a font that has Romanian diacritics.

## Kickoff prompt for Claude

Paste at hour 1, after phase S0 is done, with both PRD files attached:

```
You are building my half of Clipescu during a 24-hour hackathon. Read 01-PRD-comun-Clipescu.md (the contract) and 02-PRD-Petru-companie-si-AI.md (my phases). The repo, schema, shared components and types already exist. Do not change files outside app/(company), app/(group), worker, lib/ai, lib/video, lib/review, lib/score. Do not change the schema. UI copy is Romanian, code is English. Start with Phase P1 only. Before writing code, list the files you will create and the order. After each phase, stop and give me the manual test checklist to run.
```

## v1.2 additions for your half (see section 23 of the shared PRD)

- P2.5 Campaign form: add `campaign_points` (number) and `requires_approval` (switch).
- P5.4 `/companie/campanii/[id]/clipperi`: the applicants page from section 23.4, with tabs "Cereri" and "Acceptati", the shared `AchievementRow`, sorting, and "Accepta" and "Respinge". Build it right after the review queue, because it reuses the same list layout.
- P5.5 Clipper profile drawer for companies: opens from any clipper name in your pages. Shows level, superfan score, achievements with unlock dates, best three clips.
- Motion: use the presets from `lib/motion/presets.ts` on verdict changes, job progress, tables and charts. Do not write your own timings.

If time runs out: keep the applicants list read-only with achievements visible, and drop the accept and reject buttons last.

## v1.4 additions for your half (see section 24 of the shared PRD)

- P4.12 New migration file with the schema from section 24.3.
- P4.13 `getArtistCities` and the block "Harta publicului", placed right after block 6 "Cine se uita" on the artist page. Use the fallback (ranked list with bars) if the map takes more than 30 minutes.
- P4.14 `getTopFans`, the block "Top fani din comentarii" and the invite action, placed after block 9 "Ce spun oamenii".
- P4.15 Compare page: add the row with the top three cities per artist.

Order inside P4: these come after blocks 1, 2, 3, 6 and 10 and the compare page are working. Cut order: map first (keep the list), then the invite dialog (keep the table).

## v1.5 additions for your half (see section 25 of the shared PRD)

- P5.6 New migration with the schema from section 25.1.
- P5.7 `/companie/clipperi` and `/grup/clipperi`: the clippers dashboard from section 25.2, with the cards, table and matrix views, filters, search and sort. Build it from Alex's shared components (`ClipperCard`, `AchievementRow`, `AchievementIcon`, `LevelRing`). One aggregation function `getClippersOverview(scope)` in `lib/analytics`.
- P5.5 is replaced: no profile drawer. A click on a clipper opens Alex's profile page `/clipper/[id]`.
- Company pages keep calm motion only.

Order: table view first (it is the fastest and already useful), then cards, then the matrix. Cut order: matrix, then cards.

## v1.6 additions for your half (see section 26 of the shared PRD)

- P5.8 New migration with the schema from section 26.1. Coordinate with Alex first, because it drops and recreates the two achievement tables.
- P5.9 Clippers dashboard: the matrix has 14 columns, one per trophy, with cells in the tier colour; add the filters "has trophy" and "tier at least". Icons in the table and matrix are static.
- P5.10 Group demo page: add the button "Incheie campania", which calls Alex's `finalizeCampaign(campaignId)`.
- Your review handler must keep `first_pass` correct and the simulator must keep `shares` filled, because Din Prima and Da mai departe depend on them.

## v1.7: points rules changed

See section 27 of the shared PRD. The cap on view points and the +100 for own-prompt clips are gone; streak and impact bonuses are settled at midnight and at campaign end.
