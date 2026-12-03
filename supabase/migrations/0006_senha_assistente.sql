-- Redefinição de senha por e-mail: o link carrega um token aleatório de uso
-- único; aqui fica só o sha256 dele, com validade curta.
create table if not exists password_resets (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index if not exists password_resets_user_idx on password_resets(user_id, created_at);
alter table password_resets enable row level security;

-- Assistente: uma linha por pergunta enviada, para o limite diário por conta.
-- O texto das conversas não é guardado.
create table if not exists assistant_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists assistant_usage_user_idx on assistant_usage(user_id, at);
alter table assistant_usage enable row level security;
