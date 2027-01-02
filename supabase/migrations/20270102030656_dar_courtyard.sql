DO $migration$
DECLARE
 f text:=pg_get_functiondef('frontier_private.footprint(jsonb)'::regprocedure);
 g text:=pg_get_functiondef('frontier_private.guard_append()'::regprocedure);
BEGIN
 IF strpos(f,'''dar24''')=0 THEN
  IF strpos(f,$k$('safari',8,8)$k$)=0 OR strpos(f,$k$'bayt','safari'$k$)=0 THEN RAISE EXCEPTION 'Unexpected footprint'; END IF;
  EXECUTE replace(replace(f,$key$('safari',8,8)$key$,$items$('safari',8,8),
('dar24',24,24),
('darSofa',2.6,0.92),
('darBed',2,2.16),
('darTable',2.7,2),
('darTV',2.45,0.45),
('darWard',1.85,0.6),
('darKitchen',3.45,2.55),
('darBath',1.15,0.54),
('darLav',0.55,0.81),
('darWash',0.72,0.72),
('darDesk',1.65,1.38),
('darPalm',1,1),
('darStone',3.96,0.18),
('darGlass',3.96,0.18),
('darWood',1.8,0.14),
('darTile',1.98,1.98),
('darGate',6,0.35),
('darDoor',3.4,0.3)$items$),$old$'bayt','safari'$old$,$new$'bayt','safari','dar24'$new$);
 END IF;
 IF strpos(g,'''dar24''')=0 THEN
  IF strpos(g,$k$'bayt','safari'$k$)=0 THEN RAISE EXCEPTION 'Unexpected guard'; END IF;
  EXECUTE replace(g,$old$'bayt','safari'$old$,$new$'bayt','safari','dar24'$new$);
 END IF;
END $migration$;
