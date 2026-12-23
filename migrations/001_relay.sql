-- PostgreSQL 15+, server role writes. Bind app.user_id from verified JWT per transaction.
begin;
create table users(id uuid primary key, created_at timestamptz default now());
create table businesses(id uuid primary key default gen_random_uuid(), user_id uuid not null references users, name text not null, phone text not null, unique(user_id,id));
create table automation_templates(id int primary key, name text not null, amount_paise integer not null check(amount_paise>0), definition jsonb not null);
create table orders(id uuid primary key default gen_random_uuid(), user_id uuid not null references users, business_id uuid not null, template_id int references automation_templates, amount_paise integer not null check(amount_paise>0), provider_order text unique, request_key uuid not null,status text not null, unique(user_id,request_key),unique(user_id,id),foreign key(user_id,business_id) references businesses(user_id,id));
create table payments(id uuid primary key default gen_random_uuid(),user_id uuid not null,order_id uuid not null,provider_payment text unique not null,status text not null,created_at timestamptz default now(),foreign key(user_id,order_id) references orders(user_id,id));
create table automations(id uuid primary key default gen_random_uuid(),user_id uuid not null, business_id uuid not null,template_id int not null references automation_templates,order_id uuid unique,status text not null default 'Draft',unique(user_id,id),foreign key(user_id,business_id) references businesses(user_id,id), foreign key(user_id,order_id) references orders(user_id,id));
create table automation_configurations(user_id uuid not null,automation_id uuid primary key,config jsonb not null,updated_at timestamptz default now(),foreign key(user_id,automation_id) references automations(user_id,id) on delete cascade);
create table integrations(id uuid primary key default gen_random_uuid(), user_id uuid not null,business_id uuid not null,provider text not null,secret_reference text,status text not null,foreign key(user_id,business_id) references businesses(user_id,id));
create table execution_logs(id uuid primary key default gen_random_uuid(), user_id uuid not null,automation_id uuid not null, provider_event text unique,status text not null,created_at timestamptz default now(),foreign key(user_id,automation_id) references automations(user_id,id));
create table notifications(id uuid primary key default gen_random_uuid(), user_id uuid not null references users,body text not null,read_at timestamptz,created_at timestamptz default now());
alter table users enable row level security;
create policy self_read on users for select using(id=current_setting('app.user_id',true)::uuid);
alter table automation_templates enable row level security;
create policy catalog_read on automation_templates for select using(true);
do $$
declare tbl text;
begin
foreach tbl in array array['businesses','orders','payments','automations','automation_configurations','integrations','execution_logs','notifications'] loop
execute format('alter table %I enable row level security',tbl);
execute format('create policy tenant_read on %I for select using(user_id=current_setting(''app.user_id'',true)::uuid)',tbl);
execute format('create index on %I(user_id)',tbl);
end loop;
end $$;
commit;
