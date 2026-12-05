-- Assistente vendido à parte: marcado na compra (item opcional no pagamento) ou comprado depois, de dentro da conta.
alter table users add column if not exists assistant boolean not null default false;
alter table purchases add column if not exists assistant boolean not null default false;
alter table purchases add column if not exists kind text not null default 'acesso' check (kind in ('acesso', 'assistente'));
