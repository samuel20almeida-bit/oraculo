-- Imagens enviadas pelo editor da página, guardadas no próprio banco.
create table if not exists site_assets (
  key text primary key check (key in ('capa-vsl', 'projeto')),
  mime text not null check (mime in ('image/webp', 'image/png', 'image/jpeg')),
  data bytea not null,
  bytes integer not null check (bytes > 0 and bytes <= 3145728),
  updated_at timestamptz not null default now(),
  updated_by uuid references users(id)
);
alter table site_assets enable row level security;
