-- ORÁCULO · Projeto Laplace — esquema inicial (PostgreSQL / Supabase)

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  password_hash text not null,
  -- Acesso pago conceitual (R$ 97). Nenhuma cobrança real está habilitada.
  access_status text not null default 'demonstracao'
    check (access_status in ('demonstracao', 'ativo', 'expirado')),
  default_environment text not null default 'real'
    check (default_environment in ('real', 'ficcional')),
  play_sequence boolean not null default true,
  monthly_budget_cents integer check (monthly_budget_cents is null or monthly_budget_cents >= 0),
  budget_block boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sessions_user_idx on sessions(user_id);

-- Concursos. Ambiente 'real' = concurso de um operador oficial.
-- Ambiente 'ficcional' = concurso do universo simulado (gêmeo digital).
create table if not exists contests (
  id uuid primary key default gen_random_uuid(),
  environment text not null check (environment in ('real', 'ficcional')),
  modality_id text not null,
  contest_number integer not null check (contest_number > 0),
  draw_at timestamptz not null,
  status text not null default 'aberto' check (status in ('aberto', 'apurado')),
  -- Resultado: lista de sorteios, cada um com os números por pool.
  result jsonb,
  result_source text check (result_source in ('oficial-api', 'oficial-manual', 'simulador')),
  -- Commit–reveal do estado inicial do simulador (apenas ficcional).
  state_commit text,
  state_reveal jsonb,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (environment, modality_id, contest_number)
);

-- Registro das combinações (VERITAS). Encadeado por hash, por usuário.
create table if not exists predictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  contest_id uuid not null references contests(id),
  environment text not null check (environment in ('real', 'ficcional')),
  kind text not null check (kind in ('simulacao', 'previsao-ficcional')),
  modality_id text not null,
  contest_number integer not null,
  generated_at timestamptz not null,
  model_version text not null,
  method text not null,
  games jsonb not null,
  meta jsonb not null default '{}'::jsonb,
  cost_cents integer not null default 0,
  prev_hash text not null,
  record_hash text not null unique,
  -- Preenchidos na apuração:
  performance jsonb,
  scored_at timestamptz,
  unique (user_id, prev_hash),
  -- Um registro real é sempre simulação; um ficcional é sempre previsão ficcional.
  check ((environment = 'real' and kind = 'simulacao') or (environment = 'ficcional' and kind = 'previsao-ficcional'))
);
create index if not exists predictions_user_idx on predictions(user_id, generated_at desc);
create index if not exists predictions_contest_idx on predictions(contest_id);

-- As combinações registradas são imutáveis: só a apuração pode ser gravada, uma única vez.
create or replace function predictions_immutable() returns trigger as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'VERITAS: registros de combinações não podem ser apagados';
  end if;
  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.contest_id is distinct from old.contest_id
     or new.environment is distinct from old.environment
     or new.kind is distinct from old.kind
     or new.modality_id is distinct from old.modality_id
     or new.contest_number is distinct from old.contest_number
     or new.generated_at is distinct from old.generated_at
     or new.model_version is distinct from old.model_version
     or new.method is distinct from old.method
     or new.games is distinct from old.games
     or new.meta is distinct from old.meta
     or new.cost_cents is distinct from old.cost_cents
     or new.prev_hash is distinct from old.prev_hash
     or new.record_hash is distinct from old.record_hash then
    raise exception 'VERITAS: combinações registradas são imutáveis';
  end if;
  if old.performance is not null then
    raise exception 'VERITAS: a apuração já foi registrada e não pode ser alterada';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists predictions_immutable_trg on predictions;
create trigger predictions_immutable_trg
  before update or delete on predictions
  for each row execute function predictions_immutable();

-- Um concurso apurado não pode ter o resultado alterado.
create or replace function contests_result_final() returns trigger as $$
begin
  if old.status = 'apurado' then
    raise exception 'VERITAS: concurso já apurado; o resultado é definitivo';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists contests_result_final_trg on contests;
create trigger contests_result_final_trg
  before update on contests
  for each row execute function contests_result_final();

-- EVOLUTION: versões de modelos e histórico de avaliações.
create table if not exists model_versions (
  id text primary key,
  name text not null,
  environment text not null check (environment in ('real', 'ficcional')),
  status text not null check (status in ('campeao', 'desafiante', 'aposentado')),
  description text not null,
  created_at timestamptz not null default now()
);

create table if not exists evaluations (
  id uuid primary key default gen_random_uuid(),
  model_version text not null references model_versions(id),
  dataset text not null check (dataset in ('oficial', 'gemeo-digital', 'controle-uniforme')),
  modality_id text not null,
  n integer not null,
  mean_hits double precision not null,
  chance_mean_hits double precision not null,
  z double precision not null,
  p_adjusted double precision not null,
  verdict text not null,
  decision text not null,
  run_by uuid references users(id),
  run_at timestamptz not null default now()
);
create index if not exists evaluations_model_idx on evaluations(model_version, run_at desc);

insert into model_versions (id, name, environment, status, description) values
  ('uniforme-v1', 'Uniforme', 'real', 'campeao',
   'Amostragem aleatória uniforme (CSPRNG). Referência de acaso puro; nenhuma vantagem preditiva alegada.'),
  ('frequencia-v1', 'Frequência histórica', 'real', 'desafiante',
   'Favorece números mais sorteados. Sem evidência de vantagem.'),
  ('atraso-v1', 'Atraso', 'real', 'desafiante',
   'Favorece números há mais tempo sem sair. Sem evidência de vantagem.'),
  ('bayes-dirichlet-v1', 'Bayes (Dirichlet-multinomial)', 'real', 'desafiante',
   'Média a posteriori das frequências com priori uniforme. Sem evidência de vantagem.'),
  ('causal-lorenz-v1', 'Reconstrução Causal (simulador)', 'ficcional', 'campeao',
   'Previsão determinística por ensemble a partir do estado inicial do gêmeo digital. Válida apenas no universo simulado.')
on conflict (id) do nothing;

-- Supabase: o acesso é feito apenas pelo backend (conexão direta).
-- RLS habilitado sem políticas bloqueia o acesso via API pública (anon/authenticated).
alter table users enable row level security;
alter table sessions enable row level security;
alter table contests enable row level security;
alter table predictions enable row level security;
alter table model_versions enable row level security;
alter table evaluations enable row level security;
