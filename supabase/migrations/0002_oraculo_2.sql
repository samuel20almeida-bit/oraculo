-- ORÁCULO 2.0 — simulação combinatória com experimentos fictícios.
-- As tabelas `contests` e `predictions` da versão 1 permanecem, sem uso.

alter table users add column if not exists reduce_motion boolean not null default false;
alter table users add column if not exists sound boolean not null default false;
alter table users add column if not exists haptics boolean not null default true;

create table if not exists simulations (
  id uuid primary key default gen_random_uuid(),
  -- Ordem de registro (desempata simulações criadas no mesmo instante).
  seq bigint generated always as identity,
  user_id uuid not null references users(id),
  -- Identificador do experimento (fictício), ex.: LPX-7K2M-9QAD.
  code text not null unique,
  modality_id text not null,
  created_at timestamptz not null,
  -- Combinação gerada: números por grupo, em ordem crescente.
  combination jsonb not null,
  -- Espaço combinatório total e probabilidade teórica (fração exata e valor aproximado).
  space text not null,
  odds_numerator text not null,
  odds_denominator text not null,
  one_in text not null,
  probability double precision not null,
  -- C(n, k) e posição lexicográfica por grupo; estágios executados.
  pools jsonb not null,
  stages jsonb not null,
  engine_version text not null,
  prev_hash text not null,
  record_hash text not null unique,
  -- Único campo alterável: marcação "salvo" feita pelo usuário.
  saved boolean not null default false,
  unique (user_id, prev_hash)
);
create index if not exists simulations_user_idx on simulations(user_id, created_at desc);

create or replace function simulations_immutable() returns trigger as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'VERITAS: registros de simulação não podem ser apagados';
  end if;
  if (to_jsonb(new) - 'saved') is distinct from (to_jsonb(old) - 'saved') then
    raise exception 'VERITAS: registros de simulação são imutáveis';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists simulations_immutable_trg on simulations;
create trigger simulations_immutable_trg
  before update or delete on simulations
  for each row execute function simulations_immutable();

alter table simulations enable row level security;
