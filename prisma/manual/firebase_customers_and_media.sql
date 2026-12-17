-- Server-only records. No grants or policies for PostgREST clients.
create schema if not exists gene_private;
revoke all on schema gene_private from public, anon, authenticated;
create table if not exists gene_private.customers (
  uid text primary key,
  email text not null unique,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  linked_at timestamptz not null default now()
);
create table if not exists gene_private.public_images (
  id uuid primary key,
  mime text not null check (mime in ('image/webp','image/jpeg','image/png','image/avif')),
  content bytea not null check (octet_length(content) between 1 and 1500000),
  created_at timestamptz not null default now()
);
alter table gene_private.customers enable row level security;
alter table gene_private.public_images enable row level security;
revoke all on gene_private.customers, gene_private.public_images from public, anon, authenticated;
