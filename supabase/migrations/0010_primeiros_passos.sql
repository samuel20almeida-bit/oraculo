-- Primeiros passos: o que a pessoa já abriu no aplicativo e se dispensou o roteiro.
alter table users add column if not exists tour text[] not null default '{}';
