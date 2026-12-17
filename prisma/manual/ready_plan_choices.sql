-- Server-only. The existing favorites API expects this Prisma model.
create table if not exists public.favorite_plans (
 id text primary key, "userId" text not null, "readyPlanId" text not null,
 "createdAt" timestamp(3) not null default current_timestamp,
 unique ("userId","readyPlanId")
);
alter table public.favorite_plans enable row level security;
revoke all on public.favorite_plans from public, anon, authenticated;

-- Personal edits may exist without a bookmark or an AI plan.
create table if not exists gene_private.ready_plan_choices (
 user_id uuid not null references auth.users(id) on delete cascade,
 ready_plan_id text not null, choices jsonb not null,
 primary key(user_id, ready_plan_id)
);
alter table gene_private.ready_plan_choices enable row level security;
revoke all on gene_private.ready_plan_choices from public, anon, authenticated;
