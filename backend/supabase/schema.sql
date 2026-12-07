-- Yara AI starter schema. Review and run in a NEW Supabase project.
-- Never expose the service-role key in browser code.

create extension if not exists pgcrypto;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  contact text not null,
  details text not null,
  market text not null default '',
  output text not null default '',
  status text not null default 'new' check (status in ('new','qualified','negotiating','proposal_sent','won','lost')),
  source text not null default 'website',
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  service_type text not null,
  market text not null default '',
  scope text not null,
  total_amount numeric(12,2) not null check (total_amount >= 0),
  currency text not null default 'USD' check (currency in ('USD','IRR','IRT')),
  status text not null default 'quote_requested' check (status in ('quote_requested','quoted','awaiting_payment','paid','in_production','preview_ready','revision_requested','approved','delivered','cancelled','refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  message text not null check (char_length(message) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  provider text not null default 'manual',
  provider_reference text unique,
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null,
  status text not null check (status in ('pending','paid','failed','refunded')),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.leads enable row level security;
alter table public.orders enable row level security;
alter table public.order_messages enable row level security;
alter table public.payment_events enable row level security;

-- Leads are written only by the server using the service-role key.
-- No public read/write policies are intentionally created for leads.
create policy "customers read own orders" on public.orders
  for select to authenticated using (auth.uid() = customer_id);
create policy "customers read own order messages" on public.order_messages
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );
create policy "customers send own order messages" on public.order_messages
  for insert to authenticated with check (
    sender_id = auth.uid() and exists (
      select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()
    )
  );
create policy "customers read own payment status" on public.payment_events
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );

-- Admin mutations must be implemented through a separately authenticated server
-- role/claim. Do not grant admin access by trusting a browser-supplied flag.


-- Explicit least-privilege Data API grants (added during live project setup).
-- Public clients cannot read or write leads or create/modify orders/payments.
grant usage on schema public to authenticated, service_role;
grant select on public.orders to authenticated;
grant select, insert on public.order_messages to authenticated;
grant select on public.payment_events to authenticated;
grant all on public.leads, public.orders, public.order_messages, public.payment_events to service_role;
