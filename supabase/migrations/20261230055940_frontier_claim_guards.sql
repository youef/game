alter table frontier_private.claims add column claim_id bigint generated always as identity primary key;

-- Even an invited player cannot put a freestanding structure through an
-- existing site, send locked doors, or occupy an already used wall slot.
create function frontier_private.guard_append() returns trigger
language plpgsql security invoker set search_path=pg_catalog,frontier_private as $$
declare
 added jsonb:=new.parts->-1; other jsonb; kind text:=added->>'kind'; k text;
 homes text[]:=array['qasr','villa','bayt','safari'];
 edges text[]:=array['gate','fence','wall','window','door','najdWall','rawshan','najdDoor','arcade','lattice','panorama','balustrade'];
begin
 if auth.uid()=new.owner then return new;end if;
 if jsonb_array_length(new.parts)<>jsonb_array_length(old.parts)+1 or new.parts-(-1)<>old.parts
  or added ?| array['lock','salt','hp','closeAt'] then raise exception 'denied';end if;
 for other in select value from jsonb_array_elements(old.parts) loop
  k:=other->>'kind';
  if kind=any(homes) or (k=any(homes) and (kind=any(edges) or kind in ('floor','pool','paving','farm','pergola','cabana','roof','stairs','bench'))) then
   if footprint(added) && footprint(other) then raise exception 'occupied';end if;
  elsif (kind in ('floor','pool') and k in ('floor','pool')) or (kind=any(edges) and k=any(edges)) then
   if abs((added->>'x')::numeric-(other->>'x')::numeric)<.01
    and abs((added->>'z')::numeric-(other->>'z')::numeric)<.01
    and abs((added->>'y')::numeric-(other->>'y')::numeric)<.2 then raise exception 'occupied';end if;
  end if;
 end loop;
 return new;
end $$;
revoke execute on function frontier_private.guard_append() from public,anon,authenticated;
create trigger protect_site before update of parts on frontier_private.sites
for each row execute function frontier_private.guard_append();
