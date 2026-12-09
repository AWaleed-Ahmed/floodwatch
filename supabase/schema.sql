-- FloodWatch PostgreSQL schema for Supabase (run once in the Supabase SQL Editor)

create table if not exists public.areas (
    id text primary key,
    name text not null,
    latitude double precision not null,
    longitude double precision not null,
    river_name text not null,
    city text,
    experimental boolean,
    high_susceptibility_share_pct double precision,
    river_flow_verified boolean,
    river_flow_latitude double precision,
    river_flow_longitude double precision
);

create table if not exists public.shelters (
    id text primary key,
    area_id text not null,
    name text not null,
    latitude double precision not null,
    longitude double precision not null,
    status text not null,
    contact text not null default '',
    capacity integer not null default 0,
    sample boolean not null default false,
    status_updated_at timestamptz
);

create table if not exists public.alert_rules (
    area_id text primary key,
    min_level text not null,
    enabled boolean not null default true
);

create table if not exists public.alerts (
    id text primary key,
    area_id text not null,
    level text not null,
    message text not null,
    reason text not null,
    created_at timestamptz not null,
    demo boolean not null default false
);

create table if not exists public.subscriptions (
    id text primary key,
    user_id text not null,
    area_id text not null,
    min_level text not null,
    created_at timestamptz not null
);

create table if not exists public.baselines (
    area_id text primary key,
    median double precision not null,
    sample_count integer not null,
    first_year integer not null,
    last_year integer not null,
    computed_at timestamptz not null
);

create table if not exists public.incidents (
    id text primary key,
    title text not null,
    type text not null,
    latitude double precision not null,
    longitude double precision not null,
    description text not null default '',
    status text not null,
    assigned_team_id text,
    created_by text not null,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    version bigint not null default 1,
    history jsonb not null default '[]'::jsonb,
    help_request jsonb
);

create table if not exists public.supplies (
    id text primary key,
    item text not null,
    unit text not null,
    available integer not null,
    allocated integer not null,
    version bigint not null default 1,
    updated_at timestamptz not null
);

create table if not exists public.allocations (
    id text primary key,
    supply_id text not null,
    incident_id text not null,
    quantity integer not null,
    status text not null,
    allocated_by text not null,
    allocated_at timestamptz not null,
    closed_at timestamptz
);

create table if not exists public.teams (
    id text primary key,
    name text not null,
    member_count integer not null
);

create table if not exists public.volunteers (
    id text primary key,
    name text not null,
    phone text not null,
    skills jsonb not null default '[]'::jsonb,
    team_id text,
    available boolean not null default true
);

create table if not exists public.users (
    id text primary key,
    email text not null unique,
    username text not null unique,
    password_hash text not null,
    display_name text not null,
    role text not null,
    team_id text,
    created_at timestamptz not null default now(),
    terms_version text,
    terms_accepted_at timestamptz,
    email_alerts boolean not null default false
);

alter table public.users add column if not exists terms_version text;
alter table public.users add column if not exists terms_accepted_at timestamptz;
alter table public.users add column if not exists email_alerts boolean not null default false;

alter table public.areas enable row level security;
alter table public.shelters enable row level security;
alter table public.alert_rules enable row level security;
alter table public.alerts enable row level security;
alter table public.subscriptions enable row level security;
alter table public.baselines enable row level security;
alter table public.incidents enable row level security;
alter table public.supplies enable row level security;
alter table public.allocations enable row level security;
alter table public.teams enable row level security;
alter table public.volunteers enable row level security;
alter table public.users enable row level security;

grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
