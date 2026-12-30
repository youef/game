// Public onboarding only. Users sign in directly with Supabase Auth afterwards.
// The opaque address is a non-deliverable identifier, not an email recovery channel.
const headers = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "apikey, authorization, x-client-info, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
  "cache-control": "no-store",
};
const reply = (status: number, result: object) => Response.json(result, {status, headers});
async function digest(s: string) {
  const data = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(data), x => x.toString(16).padStart(2,"0")).join("");
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, {headers});
  if (req.method !== "POST" || !req.headers.get("apikey")) return reply(403,{error:"denied"});
  if (Number(req.headers.get("content-length")) > 2048) return reply(413,{error:"invalid"});
  const params = await req.json().catch(() => null);
  const {username, password} = params ?? {};
  if (typeof username !== "string" || !/^[a-z0-9_ء-ي٠-٩]{3,20}$/.test(username)
      || typeof password !== "string" || password.length < 8 || new TextEncoder().encode(password).length > 72)
    return reply(400,{error:"invalid"});
  const base = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key) return reply(503,{error:"unavailable"});
  const auth = {apikey:key, authorization:"Bearer "+key,"content-type":"application/json"};
  const ip = req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
  const slot = await fetch(base+"/rest/v1/rpc/frontier_signup_slot", {
    method:"POST",headers:auth,body:JSON.stringify({p_bucket:await digest(ip)})
  });
  if (!slot.ok) return reply(503,{error:"unavailable"});
  if (await slot.json() !== true) return reply(429,{error:"slow"});
  const email = "df."+ (await digest("frontier:"+username)).slice(0,48) +"@players.invalid";
  const response = await fetch(base+"/auth/v1/admin/users", {
    method:"POST",headers:auth,body:JSON.stringify({
      email, password, email_confirm:true, app_metadata:{frontier_name:username}
    })
  });
  if (response.ok) return reply(201,{ok:true});
  const reason = await response.json().catch(()=>({}));
  if (["email_exists","user_already_exists"].includes(reason.error_code)) return reply(409,{error:"taken"});
  return reply(400,{error:reason.error_code==="weak_password"?"weak":"invalid"});
});
