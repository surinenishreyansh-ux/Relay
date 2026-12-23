begin;
-- Apply after 002. The service hashes the per-tab nonce and normalized submission.
alter table public.waitlist add column if not exists receipt_hash text
 check (receipt_hash ~ '^[a-f0-9]{64}$');
create unique index if not exists relay_receipt_unique on public.waitlist(receipt_hash) where receipt_hash is not null;
create or replace function public.relay_join(details jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare retry_key text := details->>'retry_key'; ref uuid; n bigint; code uuid;
begin
 -- Serialize allocation through commit. Failed and conflicting inserts consume no numbers.
 perform pg_advisory_xact_lock(8845147001);
 if retry_key is not null then
   select queue_number,referral_code,referred_by into n,code,ref
   from public.waitlist w
   where w.receipt_hash=retry_key and w.email=details->>'email'
     and w.phone_number=details->>'phone_number' and w.created_at>now()-interval '24 hours';
   if found then
     return jsonb_build_object('number',n,'code',code,'referred',ref is not null,'recovered',true);
   end if;
 end if;
 select id into ref from public.waitlist where referral_code=nullif(details->>'ref','')::uuid and status<>'Archived';
 insert into public.waitlist(receipt_hash,queue_number,full_name,business_name,email,phone_number,business_category,interested_automations,city,preferred_language,business_challenge,current_tools,additional_requirements,referred_by,consent_accepted,marketing_consent,registration_source)
 values (retry_key,(select coalesce(max(queue_number),0)+1 from public.waitlist), details->>'full_name',details->>'business_name',lower(btrim(details->>'email')),details->>'phone_number',details->>'business_category',array(select jsonb_array_elements_text(details->'interested_automations')),details->>'city',details->>'preferred_language',details->>'business_challenge',details->>'current_tools',details->>'additional_requirements',ref,(details->>'consent_accepted')::boolean,coalesce((details->>'marketing_consent')::boolean,false),case when ref is null then 'website' else 'referral' end)
 on conflict do nothing returning queue_number,referral_code into n,code;
 if n is null then return '{}'::jsonb; end if;
 return jsonb_build_object('number',n,'code',code,'referred',ref is not null);
end $$;

revoke all on function public.relay_join(jsonb) from public,anon,authenticated;
grant execute on function public.relay_join(jsonb) to service_role;
commit;
