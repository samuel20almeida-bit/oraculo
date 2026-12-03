-- Concursos reais que chegaram depois do histórico que acompanha o aplicativo.
create table if not exists draws (
  modality_id text not null,
  contest integer not null check (contest > 0),
  draw_date text not null,
  numbers jsonb not null,
  source text not null,
  created_at timestamptz not null default now(),
  primary key (modality_id, contest)
);
alter table draws enable row level security;
