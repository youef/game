-- Accounts are managed by Supabase Auth. All direct data access is private.
create schema frontier_private;
revoke all on schema frontier_private from public, anon, authenticated;
set local search_path = frontier_private, pg_catalog;
create table players (
 id uuid primary key references auth.users on delete cascade,
 username text not null unique check(username collate "C" ~ '^[a-z0-9_ء-ي٠-٩]{3,20}$')
);
create table attempts(bucket text primary key, until_at timestamptz not null, hits int not null);
create table worlds (
 room text primary key, version bigint not null default 0
);
create table sites (
 room text references worlds, owner uuid references players on delete cascade,
 rev int not null default 0, parts jsonb not null default '[]',
 primary key(room,owner)
);
create table invitations (
 room text not null, owner uuid not null, helper uuid not null references players on delete cascade,
 primary key(room,owner,helper), check(owner<>helper),
 foreign key(room,owner) references sites on delete cascade
);
create table claims (
 room text not null, owner uuid not null, area box not null,
 foreign key(room,owner) references sites on delete cascade
);
create index claims_area on claims using gist(area);
create index claims_site on claims(room,owner);
create index invitations_helper on invitations(helper,room);
create index sites_owner on sites(owner);
alter table players enable row level security;

alter table attempts enable row level security;
alter table worlds enable row level security;
alter table sites enable row level security;
alter table invitations enable row level security;
alter table claims enable row level security;
revoke all on all tables in schema frontier_private from public, anon, authenticated;


-- Edge registration throttle. The request bucket is a digest, never a raw IP.
create function public.frontier_signup_slot(p_bucket text) returns boolean
language plpgsql security invoker set search_path=pg_catalog,frontier_private as $$
declare allowed boolean;
begin
 delete from attempts where until_at<now();
 insert into attempts values(p_bucket,now()+interval '10 minutes',1)
 on conflict(bucket) do update set hits=attempts.hits+1 returning hits<=10 into allowed;
 return allowed;
end $$;
grant usage on schema frontier_private to service_role;
grant select,update,insert,delete on attempts to service_role;
revoke execute on function public.frontier_signup_slot(text) from public,anon,authenticated;
grant execute on function public.frontier_signup_slot(text) to service_role;
-- Only send visual fields to other players. Door salts, codes and hashes stay private.
create or replace function frontier_private.visible_parts(items jsonb) returns jsonb
language sql immutable set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
 'kind',p->'kind','x',p->'x','z',p->'z','y',p->'y','r',p->'r','level',p->'level',
 'cellX',p->'cellX','cellZ',p->'cellZ','grade',p->'grade','sunken',p->'sunken',
 'join',p->'join','planted',p->'planted','open',coalesce(p->>'lock','')='' and p->'open'='true'
 )) order by i),'[]') from jsonb_array_elements(items) with ordinality as e(p,i)
$$;

-- Server-side dimensions in metres. The browser cannot supply a smaller claim.
create or replace function frontier_private.footprint(p jsonb) returns box
language plpgsql immutable set search_path=pg_catalog as $$
declare
 k text:=p->>'kind'; x numeric:=(p->>'x')::numeric; z numeric:=(p->>'z')::numeric;
 r int:=(p->>'r')::int; w numeric; d numeric; tmp numeric;
begin
 if p is null or jsonb_typeof(p)<>'object' or not p ?& array['x','z','y','r','kind'] or
    exists(select 1 from unnest(array['x','z','y','r','grade','level','cellX','cellZ','hp','closeAt','ready']) f
           where p ? f and jsonb_typeof(p->f)<>'number') or
    jsonb_typeof(p->'kind')<>'string' or abs(x)>1280 or abs(z)>1280 or abs((p->>'y')::numeric)>180 or
    abs(round(4*x)-4*x)>.0001 or abs(round(4*z)-4*z)>.0001 or r not between 0 and 3 or
    coalesce((p->>'grade')::int,0) not between 0 and 3 or coalesce((p->>'level')::int,0) not between 0 and 4
    or length(p::text)>1200 then raise exception 'invalid_piece'; end if;
 select spec.w,spec.d into w,d from (values
  ('floor',4,4),
  ('wall',4,0.24),
  ('door',4,0.24),
  ('window',4,0.24),
  ('najdWall',4,0.24),
  ('najdDoor',4,0.24),
  ('rawshan',4,0.24),
  ('stairs',4,4),
  ('roof',4,4),
  ('bench',4,4),
  ('fence',4,0.24),
  ('gate',4,0.24),
  ('farm',4,4),
  ('pool',4,4),
  ('paving',4,4),
  ('cabana',4,4),
  ('pergola',4,4),
  ('loungeChair',0.63,0.64),
  ('diwan',2.46,0.96),
  ('armchair',1.06,0.96),
  ('sadu',2.18,0.82),
  ('kingBed',1.98,2.24),
  ('screen',2,0.54),
  ('coffeeSet',1.16,1.16),
  ('dining',1.98,0.96),
  ('kitchen',2.86,0.72),
  ('wardrobe',1.58,0.76),
  ('drawers',1.23,0.6),
  ('books',1.42,0.43),
  ('kilim',2.86,1.98),
  ('brassLamp',0.59,0.59),
  ('indoorPalm',0.58,0.58),
  ('mirror',1.12,0.18),
  ('hearth',1.39,1.39),
  ('arcade',4,0.24),
  ('balustrade',4,0.24),
  ('lattice',4,0.24),
  ('panorama',4,0.24),
  ('qasr',8,8),
  ('villa',12,8),
  ('bayt',8,8),
  ('safari',8,8)
 ) as spec(id,w,d) where id=k;
 if not found then raise exception 'invalid_piece'; end if;
 if r%2=1 then tmp:=w;w:=d;d:=tmp;end if;
 -- Foundations reshape adjoining height samples. Keep independent plots apart.
 if k in ('floor','pool','qasr','villa','bayt','safari') then
  w:=ceil(w/8)*8; d:=ceil(d/8)*8;
 end if;
 return box(point(x-w/2+.001,z-d/2+.001),point(x+w/2-.001,z+d/2-.001));
end $$;

-- The owner may replace their own revision. A helper can ONLY append one
-- new unlocked piece to an invited owner's existing site. All writers lock
-- the same room row before checking current permissions, revision and areas.
create function frontier_private.world(
 p_room text, p_action text, p_to text, p_rev int, p_data jsonb, p_since bigint
) returns jsonb language plpgsql security definer
set search_path=pg_catalog,frontier_private as $$
declare
 me uuid:=auth.uid(); handle text; target uuid; v bigint; old_site sites%rowtype;
 next_parts jsonb; is_helper boolean:=false; areas box[]; snapshot jsonb;
begin
 if me is null or p_room is null or p_room collate "C" !~ '^(public-[123]|private-[A-Z0-9]{6})$'
    or p_action is null or p_action not in ('read','save','append','invite','revoke') then
  raise exception 'denied';
 end if;
 select u.raw_app_meta_data->>'frontier_name' into handle
 from auth.users u join auth.sessions s on s.user_id=u.id
 where u.id=me and s.id=(auth.jwt()->>'session_id')::uuid;
 if handle is null then raise exception 'expired'; end if;
 if not exists (select from players where id=me) then
  insert into players values(me,handle) on conflict(id) do nothing;
 end if;
 if p_action='read' then
  select coalesce((select version from worlds where room=p_room),0) into v;
  if v=p_since then return jsonb_build_object('version',v); end if;
 else
  insert into worlds(room) values(p_room) on conflict do nothing;
  select version into v from worlds where room=p_room for update;
  if p_action in ('invite','revoke','append') then
   select id into target from players where username=p_to;
   if target is null or target=me then raise exception 'no_player'; end if;
  end if;
  if p_action='invite' then
   insert into sites(room,owner) values(p_room,me) on conflict do nothing;
   insert into invitations values(p_room,me,target) on conflict do nothing;
  elsif p_action='revoke' then
   delete from invitations where room=p_room and owner=me and helper=target;
  else
   is_helper:=p_action='append';
   if is_helper then
    if not exists(select from invitations where room=p_room and owner=target and invitations.helper=me)
     then raise exception 'denied'; end if;
   else
    target:=me;
    insert into sites(room,owner) values(p_room,me) on conflict do nothing;
   end if;
   select * into strict old_site from sites where room=p_room and owner=target;
   if old_site.rev is distinct from p_rev then raise exception 'stale'; end if;
   if is_helper then
    if jsonb_typeof(p_data) is distinct from 'object' or p_data ?| array['lock','salt','closeAt','hp']
       or coalesce((p_data->>'grade')::int,0)<>0 then raise exception 'invalid_piece'; end if;
    -- Deny duplicate cells and duplicates of solid structures. Layering of
    -- furniture, walls and storeys is allowed on the same owner's floor.
    if exists(select from jsonb_array_elements(old_site.parts) b
     where b->>'kind'=p_data->>'kind' and (b->>'x')::numeric=(p_data->>'x')::numeric
      and (b->>'z')::numeric=(p_data->>'z')::numeric
      and abs((b->>'y')::numeric-(p_data->>'y')::numeric)<.12) then raise exception 'occupied'; end if;
    next_parts:=old_site.parts||jsonb_build_array(p_data);
   else
    next_parts:=p_data;
   end if;
   if jsonb_typeof(next_parts) is distinct from 'array' or jsonb_array_length(next_parts)>1024
      or pg_column_size(next_parts)>1048576 then raise exception 'invalid_piece'; end if;
   -- Compute all bounds before changing any rows. Failure rolls back the
   -- complete request including the previous footprint of a moved item.
   select array_agg(footprint(it)) into areas from jsonb_array_elements(next_parts) it;
   if exists(select from unnest(areas) a join claims c on c.area && a
      where c.room=p_room and c.owner<>target) then raise exception 'occupied'; end if;
   delete from claims where room=p_room and owner=target;
   insert into claims select p_room,target,a from unnest(areas) a;
   update sites set parts=next_parts,rev=rev+1 where room=p_room and owner=target;
  end if;
  update worlds set version=version+1 where room=p_room returning version into v;
 end if;
 select jsonb_build_object('version',v,'name',handle,
  'helpers',coalesce((select jsonb_agg(p.username order by p.username)
   from invitations i join players p on p.id=i.helper where i.room=p_room and i.owner=me),'[]'),
  'sites',coalesce((select jsonb_agg(jsonb_build_object(
   'name',p.username,'rev',s.rev,
   'assist',exists(select from invitations i where i.room=p_room and i.owner=s.owner and i.helper=me),
   'parts',case when s.owner=me then s.parts else visible_parts(s.parts) end
  ) order by p.username) from sites s join players p on p.id=s.owner
  where s.room=p_room and (s.parts<>'[]' or s.owner=me or exists(
   select from invitations i where i.room=p_room and i.owner=s.owner and i.helper=me))),'[]')
 ) into snapshot;
 return snapshot;
end $$;

-- The exposed invoker has no table privileges. The narrowly scoped private
-- function checks the live Auth session, room, owner and grants on each call.
create function public.frontier_world(
 p_room text, p_action text default 'read', p_to text default null,
 p_rev int default 0, p_data jsonb default null, p_since bigint default -1
) returns jsonb language sql security invoker set search_path='' as $$
 select frontier_private.world(p_room,p_action,p_to,p_rev,p_data,p_since)
$$;
revoke execute on all functions in schema frontier_private from public,anon,authenticated;
grant usage on schema frontier_private to authenticated;
grant execute on function frontier_private.world(text,text,text,int,jsonb,bigint) to authenticated;
revoke execute on function public.frontier_world(text,text,text,int,jsonb,bigint) from public,anon;
grant execute on function public.frontier_world(text,text,text,int,jsonb,bigint) to authenticated;
notify pgrst,'reload schema';
