-- Conteúdo editável do site (Painel → Editar página).
-- Uma linha por documento; hoje só existe 'pagina' (a página da campanha).
create table if not exists site_content (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references users(id)
);

-- Cada gravação fica no histórico, para ser possível voltar atrás.
create table if not exists site_content_history (
  id bigint generated always as identity primary key,
  key text not null,
  value jsonb not null,
  saved_at timestamptz not null default now(),
  saved_by uuid references users(id)
);
create index if not exists site_content_history_idx on site_content_history(key, id desc);

alter table site_content enable row level security;
alter table site_content_history enable row level security;
