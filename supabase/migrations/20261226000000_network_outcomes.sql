-- Private counts only. Configure ae_private.writer from a separate server-side secret digest.
create schema ae_private;
revoke all on schema ae_private from public,anon,authenticated;
create table ae_private.writer (digest text primary key);
create table ae_private.daily_outcomes (
 day date not null default (now() at time zone 'UTC')::date,
 source text not null, page text not null, action text not null, content text not null, destination text not null,
 total bigint not null default 1, primary key(day,source,page,action,content,destination)
);
alter table ae_private.writer enable row level security;
alter table ae_private.daily_outcomes enable row level security;
revoke all on all tables in schema ae_private from public,anon,authenticated;
create or replace function public.record_ae_outcome(p_key text, p_source text, p_page text, p_action text, p_content text, p_dest text)
 returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists (select 1 from ae_private.writer where digest = encode(sha256(convert_to(p_key,'UTF8')),'hex'))
 then raise insufficient_privilege; end if;
 if p_source not in ('profile','series','agile','community') or p_dest not in ('profile','series','agile','community','adplist','calendly','amazon','youtube','spotify','linkedin','email')
 or p_action not in ('completed','opened','started','downloaded','enquiry','booking','listened','read','purchase')
 or length(p_content)>32 or length(p_page)>32 then raise invalid_parameter_value; end if;
 if p_action='opened' and p_page='health' and p_content='health' then return; end if;
 insert into ae_private.daily_outcomes as d(source,page,action,content,destination)
 values (p_source,p_page,p_action,p_content,p_dest)
 on conflict (day,source,page,action,content,destination) do update set total=d.total+1;
end $$;
revoke all on function public.record_ae_outcome(text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.record_ae_outcome(text,text,text,text,text,text) to anon,service_role;
-- Owner-only report. The outcome reflects an action on the site, not an external confirmation.
create view ae_private.report_30_days with (security_invoker=true) as
 select source,page,content,destination,case action
   when 'booking' then 'booking link' when 'purchase' then 'retailer link'
   when 'listened' then 'listen link' when 'enquiry' then 'email link'
   when 'downloaded' then 'download link' when 'read' then 'chapter link'
   else action end as outcome,sum(total) as actions
 from ae_private.daily_outcomes where day >= (now() at time zone 'UTC')::date - 29
 group by source,page,content,destination,action order by actions desc;
