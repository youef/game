create or replace function frontier_private.visible_parts(items jsonb) returns jsonb
language sql immutable set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
 'kind',p->'kind','x',p->'x','z',p->'z','y',p->'y','r',p->'r','level',p->'level',
 'cellX',p->'cellX','cellZ',p->'cellZ','grade',p->'grade','sunken',p->'sunken',
 'finish',case when jsonb_typeof(p->'finish')='number' and (p->>'finish') ~ '^([1-9]|1[0-2])$' then p->'finish' end,
 'join',p->'join','planted',p->'planted','open',coalesce(p->>'lock','')='' and p->'open'='true'
 )) order by i),'[]') from jsonb_array_elements(items) with ordinality as e(p,i)
$$;
