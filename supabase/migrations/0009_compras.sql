-- Compras feitas pelo link de pagamento da Stripe. Nenhum dado de cartão passa pelo site:
-- só chega aqui o aviso assinado de que a sessão de pagamento foi concluída.
create table if not exists purchases (
  id uuid primary key default gen_random_uuid(),
  stripe_session_id text not null unique,
  payment_intent text,
  -- Referência aleatória guardada no navegador de quem iniciou a compra (só o hash).
  ref_hash text,
  email text,
  amount_cents integer not null,
  currency text not null,
  status text not null check (status in ('pendente', 'pago', 'reembolsado')),
  user_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  refunded_at timestamptz
);
create index if not exists purchases_email_idx on purchases(email);
create index if not exists purchases_intent_idx on purchases(payment_intent);
alter table purchases enable row level security;

-- Eventos já tratados: a Stripe pode entregar o mesmo aviso mais de uma vez.
create table if not exists stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);
alter table stripe_events enable row level security;
