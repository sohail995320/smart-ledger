-- Run once, after 001_core.sql. Lets business members edit a party's name and phone only.
create policy u on parties for update to authenticated
  using(has_role(business_id,array['owner','admin','staff']))
  with check(has_role(business_id,array['owner','admin','staff']));
grant update(name,phone) on parties to authenticated;
