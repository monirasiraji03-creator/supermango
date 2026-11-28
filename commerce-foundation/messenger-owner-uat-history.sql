-- Preserve closed owner test attempts before rearming the existing one-slot test gate.
create table sm_messenger_test_gate.owner_run_history (
 starts_at timestamptz primary key,
 expires_at timestamptz not null,
 accepted_key text,
 accepted_at timestamptz,
 closed_at timestamptz not null,
 archived_at timestamptz not null default clock_timestamp()
);
alter table sm_messenger_test_gate.owner_run_history enable row level security;
revoke all on sm_messenger_test_gate.owner_run_history from public,anon,authenticated,service_role;
