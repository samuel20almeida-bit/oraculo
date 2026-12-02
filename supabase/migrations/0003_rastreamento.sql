-- Rastreamento próprio da página da campanha (sem terceiros).
-- Só são gravados eventos de visitantes que aceitaram o aviso de cookies.
-- Não se guarda IP, nome, e-mail nem impressão digital do aparelho:
-- `visitor` e `session` são identificadores aleatórios criados no navegador.

create table if not exists events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  visitor uuid not null,
  session uuid not null,
  name text not null check (name in (
    'page_view', 'section_view', 'vsl_play', 'vsl_act', 'vsl_progress',
    'choice_click', 'checkout_view', 'checkout_confirm', 'checkout_done', 'app_enter'
  )),
  props jsonb not null default '{}'::jsonb,
  path text not null,
  device text not null check (device in ('celular', 'desktop')),
  referrer_host text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text
);
create index if not exists events_at_idx on events(at);
create index if not exists events_name_idx on events(name, at);

alter table events enable row level security;
