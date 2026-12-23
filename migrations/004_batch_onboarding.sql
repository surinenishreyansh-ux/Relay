begin;
-- Keep CRM stages, legacy contact data, queue numbers and UUID share links.
alter table public.waitlist rename column status to crm_status;
alter table public.waitlist
 alter column full_name drop not null, alter column business_name drop not null,
 alter column phone_number drop not null, alter column business_category drop not null,
 drop constraint waitlist_interested_automations_check,
 add check(cardinality(interested_automations)<=9),
 alter column referral_code drop default,
 alter column referral_code type text using referral_code::text,
 add column use_case text check(length(use_case)<=100),
 add column status text not null default 'pending' check(status in ('pending','confirmed','invited','activated')),
 add column utm_source text check(length(utm_source)<=100),
 add column utm_medium text check(length(utm_medium)<=100),
 add column utm_campaign text check(length(utm_campaign)<=100),
 add column invite_token text unique check(invite_token ~ '^[0-9a-f]{64}$'),
 add column invited_at timestamptz, add column confirmed_at timestamptz,
 add column activated_at timestamptz;
alter table public.waitlist alter column referral_code set default
 translate(rtrim(encode(uuid_send(gen_random_uuid()),'base64'),'='),'+/','-_');
-- Preserve prior outreach history without fabricating invite times or confirmation.
update public.waitlist set use_case=interested_automations[1],
 status=case crm_status when 'Invited' then 'invited' when 'Converted' then 'activated' else 'pending' end;
grant update(status,invite_token,invited_at,confirmed_at,activated_at) on public.waitlist to service_role;
create or replace function public.relay_join(details jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare retry_key text := details->>'retry_key'; ref uuid; n bigint; code text;
begin
 -- Serialize allocation through commit. Failed and conflicting inserts consume no numbers.
 perform pg_advisory_xact_lock(8845147001);
 if retry_key is not null then
   select queue_number,referral_code,referred_by into n,code,ref
   from public.waitlist w
   where w.receipt_hash=retry_key and w.email=details->>'email'
     and w.phone_number is not distinct from (details->>'phone_number')
     and (w.phone_number is null or w.created_at>now()-interval '24 hours');
   if found then
     return jsonb_build_object('number',n,'code',code,'referred',ref is not null,'recovered',true,
       'use_case', (select use_case from public.waitlist where queue_number=n),
       'referrals',(select count(*) from public.waitlist r where r.referred_by=(select id from public.waitlist where queue_number=n) and r.crm_status<>'Archived'));
   end if;
 end if;
 select id into ref from public.waitlist where referral_code=nullif(details->>'ref','') and crm_status<>'Archived';
 insert into public.waitlist(use_case,utm_source,utm_medium,utm_campaign,receipt_hash,queue_number,full_name,business_name,email,phone_number,business_category,interested_automations,city,preferred_language,business_challenge,current_tools,additional_requirements,referred_by,consent_accepted,marketing_consent,registration_source)
 values (coalesce(details->>'use_case',details->'interested_automations'->>0),details->>'utm_source',details->>'utm_medium',details->>'utm_campaign',retry_key,(select coalesce(max(queue_number),0)+1 from public.waitlist), details->>'full_name',details->>'business_name',lower(btrim(details->>'email')),details->>'phone_number',details->>'business_category',array(select jsonb_array_elements_text(details->'interested_automations')),details->>'city',details->>'preferred_language',details->>'business_challenge',details->>'current_tools',details->>'additional_requirements',ref,(details->>'consent_accepted')::boolean,coalesce((details->>'marketing_consent')::boolean,false),case when ref is null then 'website' else 'referral' end)
 on conflict do nothing returning queue_number,referral_code into n,code;
 if n is null then return '{}'::jsonb; end if;
 return jsonb_build_object('number',n,'code',code,'referred',ref is not null,'referrals',0,'use_case',details->>'use_case');
end $$;


-- Only digests enter PostgreSQL. Reissuing explicitly rotates an outstanding link.
create function public.relay_invite(batch jsonb, reissue boolean)
returns table(id uuid,email text) language sql security invoker set search_path='' as $$
 update public.waitlist w set status='invited',invite_token=x.digest,invited_at=now(),updated_at=now()
 from jsonb_to_recordset(batch) as x(id uuid,digest text)
 where w.id=x.id and w.crm_status<>'Archived' and jsonb_array_length(batch) between 1 and 20
 and (case when reissue then w.status='invited' else w.status in ('pending','confirmed') end)
 returning w.id,w.email
$$;
create function public.relay_redeem(digest text)
returns boolean language sql security invoker set search_path='' as $$
 with used as (
 update public.waitlist set status='activated', invite_token=null, activated_at=now(),
 confirmed_at=coalesce(confirmed_at,now()), updated_at=now()
 where invite_token=digest and status='invited' and crm_status<>'Archived'
 and invited_at>now()-interval '7 days' returning id
 ) select exists(select from used)
$$;

drop function public.relay_report(text,text,integer,integer);
create function public.relay_report(term text default '', stage text default '', offset_rows integer default 0, page_size integer default 20,
 lifecycle text default '', purpose text default '', min_refs integer default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
with matches as (
 select w.*, (select count(*) from public.waitlist r where r.referred_by=w.id and r.crm_status<>'Archived') as referrals
 from public.waitlist w where (lifecycle='' or w.status=lifecycle) and (purpose='' or w.use_case=purpose) and (stage='' or w.crm_status=stage)
 and (term='' or strpos(lower(concat_ws(' ',full_name,business_name,email,phone_number,city,business_category,queue_number)),lower(term))>0)
), filtered as (select * from matches where referrals>=min_refs), page as (
 select * from filtered order by queue_number desc limit least(500,page_size) offset offset_rows
), counts as (
 select 'Automations' kind, unnest(interested_automations) label from public.waitlist
 union all select 'Businesses',coalesce(business_category,'Unspecified') from public.waitlist
 union all select 'Cities',coalesce(nullif(city,''),'Unspecified') from public.waitlist
 union all select 'Daily registrations',to_char(created_at at time zone 'UTC','YYYY-MM-DD') from public.waitlist
), grouped as (
 select kind,label,count(*) as total from counts group by kind,label
)
select jsonb_build_object(
 'total',count(*),'today', count(*) filter(where created_at>=date_trunc('day',now(),'UTC')),
 'week',count(*) filter(where created_at>=date_trunc('week',now(),'UTC')),
 'referrals',count(*) filter(where referred_by is not null and crm_status<>'Archived'),
 'groups',coalesce((select jsonb_agg(g order by total desc,label) from grouped g),'[]'::jsonb),
 'matched',(select count(*) from filtered),
 'rows',coalesce((select jsonb_agg(to_jsonb(p)-'receipt_hash'-'invite_token' order by queue_number desc) from page p),'[]'::jsonb)
) from public.waitlist
$$;
revoke all on function public.relay_join(jsonb),public.relay_report(text,text,integer,integer,text,text,integer),public.relay_invite(jsonb,boolean),public.relay_redeem(text) from public,anon,authenticated;
grant execute on function public.relay_join(jsonb),public.relay_report(text,text,integer,integer,text,text,integer),public.relay_invite(jsonb,boolean),public.relay_redeem(text) to service_role;
notify pgrst, 'reload schema';
commit;
