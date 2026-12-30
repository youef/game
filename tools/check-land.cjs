// Disposable local Postgres only. Uses the pg package and a blank test database.
// Never point this at a live Supabase project.
const pg=require('pg'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const cfg={database:process.env.PGDATABASE,host:process.env.PGHOST}
if(!/^frontier_test_[a-z0-9]+$/.test(cfg.database||'')||!['127.0.0.1','localhost'].includes(cfg.host)&&!cfg.host?.startsWith('/'))
 throw Error('Set PGHOST to a local socket or loopback and PGDATABASE to a fresh frontier_test_* database')
const db=new pg.Pool(cfg)
async function init(){
 await db.query(`do $$ begin
 if not exists(select from pg_roles where rolname='anon') then create role anon;create role authenticated;create role service_role bypassrls;end if;end $$;
 create schema if not exists auth;
 create table if not exists auth.users(id uuid primary key,raw_app_meta_data jsonb);
 create table if not exists auth.sessions(id uuid primary key,user_id uuid);
 create or replace function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
 create or replace function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('session_id',current_setting('test.sid'))$$;`)

 const dir=path.join(__dirname,'../supabase/migrations')
 for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())
  await db.query('begin;'+fs.readFileSync(path.join(dir,file),'utf8')+';commit;')
}
const id=()=>crypto.randomUUID(),seed=id().slice(0,5)
async function user(name){
 const uid=id(),sid=id()
 await db.query("insert into auth.users values($1,$2)",[uid,{frontier_name:name+seed}])
 await db.query("insert into auth.sessions values($1,$2)",[sid,uid])
 return {uid,sid,name:name+seed}
}
async function run(user,params={},role='authenticated',sql=''){
 const c=await db.connect()
 try{
  await c.query("begin;set local role "+role)
  await c.query("select set_config('test.uid',$1,true),set_config('test.sid',$2,true)",[user.uid,user.sid])
  let r=sql?await c.query(sql):await c.query('select public.frontier_world($1,$2,$3,$4,$5,$6) r',[params.p_room||('private-'+seed.toUpperCase()+'A'),params.p_action||'read',params.p_to,params.p_rev??0,JSON.stringify(params.p_data??null),params.p_since??-1])
  await c.query('commit')
  return r.rows[0].r
 }catch(e){await c.query('rollback');throw e}finally{c.release()}
}
async function test(){
 const [a,b,c]=await Promise.all(['فهد','moh','sal'].map(user))
 await Promise.all([a,b,c].map(u=>run(u)))
 const floor={kind:'floor',x:0,y:.24,z:0,r:0,cellX:0,cellZ:0,level:0,grade:0}
 const first={p_action:'save',p_data:[floor]}
 const race=await Promise.allSettled([run(a,first),run(b,first)])
 assert.equal(race.filter(x=>x.status==='fulfilled').length,1,JSON.stringify(race));assert.match(race.find(x=>x.reason).reason.message,/occupied/)
 const [win,other]=race[0].value?[a,b]:[b,a]
 await assert.rejects(run(other,{...first,p_data:[{...floor,kind:'villa',x:4,r:1}]}),/occupied/)
 await assert.rejects(run(win,first),/stale/)
 const add={p_action:'append',p_to:win.name,p_data:{...floor,kind:'wall',z:2},p_rev:1}
 await assert.rejects(run(other,add),/denied/)
 await run(win,{p_action:'invite',p_to:other.name})
 await run(other,add)
 await assert.rejects(run(other,{...add,p_rev:2}),/occupied/)
 await assert.rejects(run(other,{...add,p_rev:2,p_data:{...floor,kind:'villa'}}),/occupied/)
 await assert.rejects(run(other,{...add,p_rev:2,p_data:{...floor,kind:'window',z:2}}),/occupied/)
 await run(win,{p_action:'revoke',p_to:other.name})
 await assert.rejects(run(other,{...add,p_rev:2}),/denied/)
 const own=await run(win,{p_action:'save',p_rev:2,p_data:[floor,{...floor,kind:'door',z:2,lock:'secret',salt:'abc',open:true}]})
 assert.equal(own.sites[0].parts[1].lock,'secret')
 const visitor=await run(c)
 assert.equal(visitor.sites[0].parts[1].lock,undefined);assert.equal(visitor.sites[0].parts[1].open,false)
 assert.deepEqual(await run(c,{p_since:visitor.version}),{version:visitor.version})
 await assert.rejects(run(other,{},'authenticated','select * from frontier_private.players'),/permission denied/)
 await assert.rejects(run(c,{},'anon'),/permission denied/)
 await assert.rejects(run({...c,sid:id()}),/expired/)
 await assert.rejects(run(other,{...first,p_data:[{...floor,kind:'faked'}]}),/invalid_piece/)
 await run(other,{...first,p_room:'private-'+seed.toUpperCase()+'B'})
 await run(win,{p_action:'save',p_rev:3,p_data:[]});await run(other,first)
 console.log('PASS concurrent claim, rotated footprints, revisions, invitations & revocation, privacy, roles, rooms, release')
}
init().then(test).catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.end())
