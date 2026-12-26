create table businesses(id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name))>0), currency text not null default 'PKR', created_at timestamptz not null default now());
create table memberships(business_id uuid references businesses, user_id uuid references auth.users, role text not null check(role in('owner','admin','staff')), primary key(business_id,user_id));
create table parties(id uuid primary key default gen_random_uuid(), business_id uuid not null references businesses, kind text not null check(kind in('customer','supplier')), name text not null check(length(trim(name))>0), phone text, unique(business_id,id));
create table transactions(id uuid primary key default gen_random_uuid(), business_id uuid not null, party_id uuid not null, type text not null, signed numeric(14,2) not null check(signed<>0), method text not null, description text not null default '', occurred_on date not null, created_by uuid not null default auth.uid(), created_at timestamptz not null default now(), request_id uuid not null, reverses uuid unique references transactions, unique(business_id,request_id), foreign key(business_id,party_id) references parties(business_id,id));
create index on transactions(business_id,created_at desc);
create index on transactions(party_id);

create function has_role(b uuid, roles text[]) returns boolean language sql stable security definer set search_path='' as
$$select exists(select 1 from public.memberships where business_id=b and user_id=auth.uid() and role=any(roles))$$;

create function create_business(p_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare b uuid; begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 insert into public.businesses(name) values(p_name) returning id into b;
 insert into public.memberships values(b,auth.uid(),'owner'); return b; end$$;

create function add_entry(p_business uuid,p_party uuid,p_type text,p_amount numeric,p_method text,p_desc text,p_date date,p_request uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare s int; r public.transactions; begin
 if not public.has_role(p_business,array['owner','admin','staff']) then raise exception 'Not allowed'; end if;
 if p_amount is null or p_amount<=0 or p_amount<>round(p_amount,2) then raise exception 'Enter a positive amount with at most 2 decimals'; end if;
 s := case when p_type in('debit','payment_made','refund','opening_debit','adjust_debit') then 1
           when p_type in('credit','payment_received','opening_credit','adjust_credit') then -1 end;
 if s is null then raise exception 'Unknown type'; end if;
 if p_type like 'adjust%' and not public.has_role(p_business,array['owner','admin']) then raise exception 'Only owners and admins can adjust'; end if;
 insert into public.transactions(business_id,party_id,type,signed,method,description,occurred_on,request_id)
 values(p_business,p_party,p_type,s*p_amount,p_method,coalesce(p_desc,''),p_date,p_request)
 on conflict(business_id,request_id) do nothing;
 select * into r from public.transactions where business_id=p_business and request_id=p_request;
 if (r.party_id,r.type,r.signed) is distinct from (p_party,p_type,(s*p_amount)::numeric(14,2)) then raise exception 'An earlier attempt was already saved. Check recent entries'; end if;
 return r.id; end$$;

create function reverse_entry(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.transactions; begin
 select * into r from public.transactions where id=p_id;
 if r.id is null or not public.has_role(r.business_id,array['owner','admin']) then raise exception 'Not allowed'; end if;
 if r.reverses is not null then raise exception 'A reversal cannot be reversed'; end if;
 insert into public.transactions(business_id,party_id,type,signed,method,description,occurred_on,request_id,reverses)
 values(r.business_id,r.party_id,'reversal',-r.signed,r.method,'Reversal',current_date,gen_random_uuid(),r.id); end$$;

create view balances with(security_invoker=true) as
 select p.id,p.business_id,p.name,p.kind,p.phone,coalesce(sum(t.signed),0)::text balance from parties p left join transactions t on t.party_id=p.id group by p.id;

alter table businesses enable row level security;
alter table memberships enable row level security;
alter table parties enable row level security;
alter table transactions enable row level security;
create policy r on businesses for select to authenticated using(has_role(id,array['owner','admin','staff']));
create policy r on memberships for select to authenticated using(user_id=auth.uid());
create policy r on parties for select to authenticated using(has_role(business_id,array['owner','admin','staff']));
create policy i on parties for insert to authenticated with check(has_role(business_id,array['owner','admin','staff']));
create policy r on transactions for select to authenticated using(has_role(business_id,array['owner','admin','staff']));
revoke all on businesses,memberships,parties,transactions,balances from anon,authenticated;
grant select on businesses,memberships,parties,transactions,balances to authenticated;
grant insert(business_id,kind,name,phone) on parties to authenticated;
revoke execute on function has_role,create_business,add_entry,reverse_entry from public,anon;
grant execute on function has_role,create_business,add_entry,reverse_entry to authenticated;
