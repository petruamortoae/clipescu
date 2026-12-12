-- Clipescu base data (shared PRD sections 17 and 23.3). Everything is fictional.
-- Safe to run more than once. Accounts are created WITHOUT a usable password:
-- run `npm run seed:passwords` afterwards to set SEED_PASSWORD on all of them.
-- Submissions, metrics, results and comments come from supabase/seed-analytics.ts (Alex).

-- Companies ------------------------------------------------------------------
insert into public.companies (id, name, slug, type) values
  ('10000000-0000-4000-8000-000000000001', 'Label Demo',    'label-demo',    'label'),
  ('10000000-0000-4000-8000-000000000002', 'Festival Demo', 'festival-demo', 'festival'),
  ('10000000-0000-4000-8000-000000000003', 'Studio Demo',   'studio-demo',   'film')
on conflict do nothing;

-- Users ----------------------------------------------------------------------
create temporary table seed_users (
  id uuid, email text, role public.role_t, display_name text, company_id uuid
);
insert into seed_users values
  ('20000000-0000-4000-8000-000000000001', 'grup@clipescu.test',      'group_admin', 'Admin Grup',       null),
  ('20000000-0000-4000-8000-000000000002', 'label@clipescu.test',     'company',     'Label Demo',       '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000003', 'festival@clipescu.test',  'company',     'Festival Demo',    '10000000-0000-4000-8000-000000000002'),
  ('30000000-0000-4000-8000-000000000001', 'clipper1@clipescu.test',  'clipper',     'Andrei Munteanu',  null),
  ('30000000-0000-4000-8000-000000000002', 'clipper2@clipescu.test',  'clipper',     'Ioana Dobre',      null),
  ('30000000-0000-4000-8000-000000000003', 'clipper3@clipescu.test',  'clipper',     'Vlad Cristea',     null),
  ('30000000-0000-4000-8000-000000000004', 'clipper4@clipescu.test',  'clipper',     'Bianca Stan',      null),
  ('30000000-0000-4000-8000-000000000005', 'clipper5@clipescu.test',  'clipper',     'Ștefan Lupu',      null),
  ('30000000-0000-4000-8000-000000000006', 'clipper6@clipescu.test',  'clipper',     'Teodora Neagu',    null),
  ('30000000-0000-4000-8000-000000000007', 'clipper7@clipescu.test',  'clipper',     'Răzvan Pavel',     null),
  ('30000000-0000-4000-8000-000000000008', 'clipper8@clipescu.test',  'clipper',     'Mara Voicu',       null),
  ('30000000-0000-4000-8000-000000000009', 'clipper9@clipescu.test',  'clipper',     'Darius Enache',    null),
  ('30000000-0000-4000-8000-000000000010', 'clipper10@clipescu.test', 'clipper',     'Alexia Tudor',     null),
  ('30000000-0000-4000-8000-000000000011', 'clipper11@clipescu.test', 'clipper',     'Matei Oprea',      null),
  ('30000000-0000-4000-8000-000000000012', 'clipper12@clipescu.test', 'clipper',     'Sânziana Barbu',   null);

-- The empty token columns are required: Supabase Auth cannot read NULL there.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
  extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', jsonb_build_object('display_name', display_name),
  now(), now(), '', '', '', ''
from seed_users
on conflict do nothing;

insert into auth.identities (
  provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
)
select
  id::text, id, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true),
  'email', now(), now(), now()
from seed_users
on conflict do nothing;

insert into public.profiles (id, role, display_name, company_id)
select id, role, display_name, company_id from seed_users
on conflict do nothing;

drop table seed_users;

-- Campaigns ------------------------------------------------------------------
-- artist_slug is always explicit: its column default is 'nova', which would put
-- other campaigns into NOVA's analytics.
insert into public.campaigns (
  id, company_id, code, title, artist_name, artist_slug, track_title, description,
  status, result_label, campaign_points, requires_approval, starts_at, ends_at
) values
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'NOVA1',
   'NOVA: Miez de noapte', 'NOVA', 'nova', 'Miez de noapte',
   'Clipuri scurte din filmările pentru noul single pop al artistei NOVA.',
   'live', 'ascultari', 500, false, now() - interval '10 days', now() + interval '20 days'),
  ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'RADU1',
   'Radu K: Betonul', 'Radu K', 'radu-k', 'Betonul',
   'Replicile tari din sesiunea de trap „Betonul”. Intrarea se face pe bază de cerere.',
   'live', 'ascultari', 500, true, now() - interval '10 days', now() + interval '20 days'),
  ('40000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'ILIN1',
   'Ilinca Dor: Scrisori', 'Ilinca Dor', 'ilinca-dor', 'Scrisori',
   'Poveștile din spatele baladei „Scrisori”, spuse de Ilinca Dor.',
   'live', 'ascultari', 500, false, now() - interval '10 days', now() + interval '20 days'),
  ('40000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'FEST1',
   'Festival Demo 2027: early bird', 'Festival Demo', 'festival-demo', null,
   'Momente de la ediția trecută, pentru biletele early bird 2027.',
   'live', 'bilete', 500, false, now() - interval '10 days', now() + interval '20 days'),
  ('40000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000003', 'FILM1',
   'Studio Demo: trailer oficial', 'Studio Demo', 'studio-demo', null,
   'Campanie în pregătire pentru trailerul noului film.',
   'draft', 'vizionari trailer', 500, false, null, null)
on conflict do nothing;

-- Missions for NOVA1 ---------------------------------------------------------
insert into public.missions (id, campaign_id, code, title, description, target, reward_points) values
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001',
   'first_clip', 'Primul clip', 'Ai primul clip aprobat în campanie.', 1, 100),
  ('50000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001',
   'own_angle', 'Unghiul tău', 'Ai aprobat un clip făcut din cererea ta.', 1, 150),
  ('50000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000001',
   'three_week', 'Trei într-o săptămână', 'Ai 3 clipuri aprobate în 7 zile.', 3, 200),
  ('50000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000001',
   'ten_k', 'Zece mii', 'Un clip trece de 10.000 de vizualizări verificate.', 10000, 300),
  ('50000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000001',
   'top_ten', 'În primii zece', 'Ajungi în top 10 în clasamentul campaniei.', 1, 250)
on conflict do nothing;

-- Rewards --------------------------------------------------------------------
insert into public.rewards (id, company_id, title, description, min_level, cost_points, stock) values
  ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001',
   'Tricou', 'Tricou oficial din colecția campaniei.', 'Argint', 1500, 50),
  ('60000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001',
   'Bilet de o zi', 'Acces o zi la festival.', 'Aur', 8000, 20),
  ('60000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001',
   'Abonament complet și meet and greet', 'Acces în toate zilele și întâlnire cu artistul.', 'Platina', 40000, 2)
on conflict do nothing;

-- Achievements (section 23.3) ------------------------------------------------
insert into public.achievements (code, title, description, icon, sort) values
  ('first_clip',   'Prima tăietură',   'Ai primul clip aprobat.',                                            'Scissors',      1),
  ('first_pass_5', 'Din prima dublă',  'Ai 5 clipuri aprobate din prima încercare.',                         'Target',        2),
  ('own_angle_3',  'Regizor',          'Ai 3 clipuri aprobate făcute din cererile tale.',                    'Lightbulb',     3),
  ('views_10k',    'Încălzire',        'Un clip trece de 10.000 de vizualizări verificate.',                 'Flame',         4),
  ('views_100k',   'Hit',              'Un clip trece de 100.000 de vizualizări verificate.',                'Rocket',        5),
  ('streak_7',     'Turneu de 7 zile', 'Ai câte un clip aprobat 7 zile la rând.',                            'CalendarCheck', 6),
  ('top_10',       'În topuri',        'Termini o campanie în top 10.',                                      'Medal',         7),
  ('podium',       'Headliner',        'Termini o campanie în top 3.',                                       'Trophy',        8),
  ('clean_10',     'Mână curată',      'Ai 10 clipuri aprobate și nicio respingere pentru conținut interzis sau sens schimbat.', 'ShieldCheck', 9),
  ('multi_artist', 'Festivalier',      'Ai clipuri aprobate pentru 3 artiști diferiți.',                     'Users',        10)
on conflict do nothing;
