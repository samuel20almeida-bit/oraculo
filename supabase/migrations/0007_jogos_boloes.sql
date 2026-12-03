-- Bolões: quem participa, quantas cotas cada um tem e quem já pagou.
create table if not exists syndicates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  quota_cents integer check (quota_cents is null or quota_cents >= 0),
  prize_cents bigint check (prize_cents is null or prize_cents >= 0),
  -- sha256 não é necessário aqui: o token só dá leitura e pode ser trocado.
  share_token text unique,
  created_at timestamptz not null default now()
);
create index if not exists syndicates_user_idx on syndicates(user_id, created_at);
alter table syndicates enable row level security;

create table if not exists syndicate_members (
  id uuid primary key default gen_random_uuid(),
  syndicate_id uuid not null references syndicates(id) on delete cascade,
  name text not null,
  quotas integer not null check (quotas > 0),
  paid boolean not null default false,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists syndicate_members_idx on syndicate_members(syndicate_id, created_at);
alter table syndicate_members enable row level security;

-- Registro de alterações do bolão: só recebe linhas novas.
create table if not exists syndicate_events (
  id bigint generated always as identity primary key,
  syndicate_id uuid not null references syndicates(id) on delete cascade,
  at timestamptz not null default now(),
  text text not null
);
create index if not exists syndicate_events_idx on syndicate_events(syndicate_id, id);
alter table syndicate_events enable row level security;

-- Jogos feitos de verdade (o bilhete continua sendo o comprovante).
create table if not exists bets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  syndicate_id uuid references syndicates(id) on delete cascade,
  modality_id text not null,
  game jsonb not null,
  contest text,
  draw_date text not null check (draw_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  cost_cents integer check (cost_cents is null or cost_cents >= 0),
  drawn jsonb,
  hits jsonb,
  checked_at timestamptz,
  prize boolean,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists bets_user_idx on bets(user_id, draw_date);
create index if not exists bets_syndicate_idx on bets(syndicate_id);
alter table bets enable row level security;

-- Um lembrete por jogo e por marco de dias restantes.
create table if not exists bet_reminders (
  bet_id uuid not null references bets(id) on delete cascade,
  milestone integer not null,
  sent_at timestamptz not null default now(),
  primary key (bet_id, milestone)
);
alter table bet_reminders enable row level security;

alter table users add column if not exists remind_email boolean not null default true;
