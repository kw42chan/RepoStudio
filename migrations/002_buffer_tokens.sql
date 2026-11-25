create table if not exists buffer_tokens (
  workspace_id text primary key,
  mode text not null,
  organization_name text,
  encrypted_access_token text,
  encrypted_refresh_token text,
  expires_at timestamptz,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table app_store enable row level security;
alter table buffer_tokens enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table app_store from anon, authenticated;
    revoke all on table buffer_tokens from anon, authenticated;
  end if;
end $$;
