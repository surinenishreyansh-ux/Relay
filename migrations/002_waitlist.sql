-- Relay early access. Run as postgres in Supabase SQL Editor.
begin;
create table if not exists public.relay_admins (
 user_id uuid primary key references auth.users(id) on delete cascade,
 assigned_at timestamptz not null default now()
);
create table if not exists public.waitlist (
 id uuid primary key default gen_random_uuid(),
 queue_number bigint not null unique check(queue_number>0),
 full_name text not null, business_name text not null,
 email text not null unique check(email=lower(btrim(email)) and length(email)<=254),
 phone_number text not null unique check(phone_number ~ '^[+][1-9][0-9]{7,14}$'),
 business_category text not null,
 interested_automations text[] not null check(cardinality(interested_automations) between 1 and 9),
 city text, preferred_language text, business_challenge text, current_tools text, additional_requirements text,
 referral_code uuid not null unique default gen_random_uuid(),
 referred_by uuid references public.waitlist(id) on delete set null check(referred_by<>id),
 consent_accepted boolean not null check(consent_accepted),
 consent_timestamp timestamptz not null default now(),
 marketing_consent boolean not null default false,
 registration_source text not null,
 status text not null default 'Waiting' check(status in ('Waiting','Contacted','Interested','Pilot selected','Invited','Converted','Archived')),
 internal_notes text not null default '',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists relay_referrals on public.waitlist(referred_by);
create index if not exists relay_created on public.waitlist(created_at);
alter table public.waitlist enable row level security;
alter table public.relay_admins enable row level security;
revoke all on public.waitlist, public.relay_admins from public, anon, authenticated, service_role;
grant usage on schema public to service_role;
grant select on public.relay_admins to service_role;
grant select,insert on public.waitlist to service_role;
grant update(status,internal_notes,updated_at) on public.waitlist to service_role;

create or replace function public.relay_join(details jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare ref uuid; n bigint; code uuid;
begin
 -- Serialize allocation through commit. Failed and conflicting inserts consume no numbers.
 perform pg_advisory_xact_lock(8845147001);
 select id into ref from public.waitlist where referral_code=nullif(details->>'ref','')::uuid and status<>'Archived';
 insert into public.waitlist(queue_number,full_name,business_name,email,phone_number,business_category,interested_automations,city,preferred_language,business_challenge,current_tools,additional_requirements,referred_by,consent_accepted,marketing_consent,registration_source)
 values ((select coalesce(max(queue_number),0)+1 from public.waitlist), details->>'full_name',details->>'business_name',lower(btrim(details->>'email')),details->>'phone_number',details->>'business_category',array(select jsonb_array_elements_text(details->'interested_automations')),details->>'city',details->>'preferred_language',details->>'business_challenge',details->>'current_tools',details->>'additional_requirements',ref,(details->>'consent_accepted')::boolean,coalesce((details->>'marketing_consent')::boolean,false),case when ref is null then 'website' else 'referral' end)
 on conflict do nothing returning queue_number,referral_code into n,code;
 if n is null then return '{}'::jsonb; end if;
 return jsonb_build_object('number',n,'code',code,'referred',ref is not null);
end $$;

create or replace function public.relay_report(term text default '', stage text default '', offset_rows integer default 0, page_size integer default 20)
returns jsonb language sql stable security invoker set search_path='' as $$
with matches as (
 select w.* from public.waitlist w where (stage='' or w.status=stage)
 and (term='' or strpos(lower(concat_ws(' ',full_name,business_name,email,phone_number,city,business_category,queue_number)),lower(term))>0)
), page as (
 select m.*, (select count(*) from public.waitlist r where r.referred_by=m.id and r.status<>'Archived') as referrals
 from matches m order by queue_number desc limit least(500,page_size) offset offset_rows
), counts as (
 select 'Automations' kind, unnest(interested_automations) label from public.waitlist
 union all select 'Businesses',business_category from public.waitlist
 union all select 'Cities',coalesce(nullif(city,''),'Unspecified') from public.waitlist
 union all select 'Daily registrations',to_char(created_at at time zone 'UTC','YYYY-MM-DD') from public.waitlist
), grouped as (
 select kind,label,count(*) as total from counts group by kind,label
)
select jsonb_build_object(
 'total',count(*),'today', count(*) filter(where created_at>=date_trunc('day',now(),'UTC')),
 'week',count(*) filter(where created_at>=date_trunc('week',now(),'UTC')),
 'referrals',count(*) filter(where referred_by is not null and status<>'Archived'),
 'groups',coalesce((select jsonb_agg(g order by total desc,label) from grouped g),'[]'::jsonb),
 'matched',(select count(*) from matches),
 'rows',coalesce((select jsonb_agg(p order by queue_number desc) from page p),'[]'::jsonb)
) from public.waitlist
$$;
revoke all on function public.relay_join(jsonb),public.relay_report(text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.relay_join(jsonb),public.relay_report(text,text,integer,integer) to service_role;
commit;
