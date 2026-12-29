-- Owner-only read. A view is an eligible surface opening, not a unique visitor.
-- Legacy rows are displayed separately. They have no comparable view denominator.
with coded as (
  select source, page, destination, total,
         action = 'opened' and content like 'v2.%' as current_format,
         case when action = 'opened' and content like 'v2.%' then split_part(content,'.',2)
              else action end as code,
         case when action = 'opened' and content like 'v2.%' then split_part(content,'.',3)
              else content end as target
    from ae_private.daily_outcomes
   where day between (now() at time zone 'UTC')::date - 29 and (now() at time zone 'UTC')::date
     and source in ('profile','series','community')
), grouped as (
  select source, page, destination, current_format, code, target, sum(total) as actions
    from coded group by source, page, destination, current_format, code, target
), counted as (
  select *, sum(actions) filter (where current_format and code='view') over (partition by source,page) as views
    from grouped
)
select source,page,case when current_format then 'v2' else 'legacy' end as format,
  case code
    when 'view' then 'Eligible view'
    when 'purchase' then 'Retailer link click' when 'store' then 'Retailer link click'
    when 'booking' then 'Schedule link click' when 'schedule' then 'Schedule link click'
    when 'listened' then 'Play link click' when 'play' then 'Play link click'
    when 'enquiry' then 'Email link click' when 'email' then 'Email link click'
    when 'read' then 'Chapter link click' when 'chapter' then 'Chapter link click'
    when 'downloaded' then 'File link click' when 'file' then 'File link click'
    when 'opened' then 'Navigation click' when 'link' then 'Navigation click'
    when 'requested' then 'Confirmation requested'
    when 'started' then 'Exercise link click' when 'result' then 'Valid edited result seen'
    when 'completed' then case when current_format then 'Exercise event' else 'Legacy exercise event' end
    when 'drafted' then 'Draft created' when 'selected' then 'Topic selected'
    when 'saved' then 'Save succeeded' when 'copied' then 'Copy succeeded'
    else code end as measure,
  target, destination, actions,
  case when current_format then views end as eligible_views,
  case when current_format and code <> 'view' then round(100.0*actions/nullif(views,0),2) end as per_100_views
from counted order by source,page,current_format desc,actions desc;
