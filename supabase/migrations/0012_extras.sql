-- Extras vendidos à parte: Protocolo do Ganhador (item opcional na compra ou avulso)
-- e Noite do Sorteio (todos os sorteios, ou só a Mega da Virada).
alter table users add column if not exists protocolo boolean not null default false;
alter table users add column if not exists sala text not null default 'nenhuma' check (sala in ('nenhuma', 'virada', 'todas'));
alter table purchases add column if not exists protocolo boolean not null default false;
alter table purchases drop constraint if exists purchases_kind_check;
alter table purchases add constraint purchases_kind_check check (kind in ('acesso', 'assistente', 'protocolo', 'sala', 'virada'));
