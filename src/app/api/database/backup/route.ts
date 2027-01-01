import { NextRequest,NextResponse } from "next/server";
import { pool } from "@/db";
import { requireAccess } from "@/lib/access";
import { toUserMessage } from "@/lib/api-errors";

const MAX_ROWS=25000;
const MAX_BYTES=3*1024*1024;
const excluded=new Set(["auth_sessions","auth_attempts"]);
const sensitive=["password_hash","password","secret","token"];
const quote=(name:string)=>'"'+name.replace(/"/g,'""')+'"';

/** Business JSON export is intentionally NOT labelled a restorable database backup.
 * Full backups (schema, constraints, sequences, password hashes, storage) must be
 * performed with pg_dump/provider snapshots, not downloaded over a web route.
 */
export async function GET(req:NextRequest){
  const auth=await requireAccess("database","view");
  if("error" in auth)return auth.error;
  const download=new URL(req.url).searchParams.get("download");
  if(download&& !auth.user.permissions.includes("*"))return NextResponse.json({error:"Super administrator permission required for business export."},{status:403});
  if(download&& download!=="json")return NextResponse.json({error:"SQL web backup is disabled because it cannot guarantee a complete restorable backup. Use provider backup/pg_dump, or download the business JSON export."},{status:400});
  const client=await pool.connect();
  try{
    await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const {rows}=await client.query<{table_name:string}>("select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by table_name");
    const tables:Array<{table:string;rows:number}>=[];
    const data:Record<string,unknown[]>={};
    let count=0,bytes=0;
    for(const {table_name:name} of rows){
      if(excluded.has(name))continue;
      const table="public."+quote(name);
      const {rows:[stats]}=await client.query<{n:string}>(`select count(*) n from ${table}`);
      const n=Number(stats.n);
      tables.push({table:name,rows:n});count+=n;
      if(download==="json"){
        if(count>MAX_ROWS)throw new Error("Dataset too large for a browser export. Use a provider backup or pg_dump.");
        const {rows:[size]}=await client.query<{bytes:string}>(`select coalesce(sum(octet_length((to_jsonb(t)-$1::text[])::text)),0)::text bytes from ${table} t`,[sensitive]);
        bytes+=Number(size.bytes)+n*2+name.length+30;
        if(bytes>MAX_BYTES)throw new Error("Dataset too large for a browser export. Use a provider backup or pg_dump.");
        const {rows:records}=await client.query<{record:unknown}>(`select to_jsonb(t)-$1::text[] as record from ${table} t`,[sensitive]);
        data[name]=records.map(r=>r.record);
      }
    }
    await client.query("COMMIT");
    if(download==="json"){
      const body=JSON.stringify({exportedAt:new Date().toISOString(),type:"business-data-export-not-restorable-backup",tables:data});
      if(Buffer.byteLength(body)>MAX_BYTES)return NextResponse.json({error:"Dataset too large; use provider backup."},{status:413});
      await client.query("insert into audit_logs(user_id,user_name,module,action,summary) values($1,$2,$3,$4,$5)",[auth.user.userId,auth.user.fullName,"database","export","Exported redacted business data"]);
      return new NextResponse(body,{headers:{"Content-Type":"application/json","Content-Disposition":`attachment; filename="shauoor-business-export-${new Date().toISOString().slice(0,10)}.json"`,"Cache-Control":"private, no-store"}});
    }
    return NextResponse.json({tables,totalTables:tables.length,totalRows:count,canDownload:auth.user.permissions.includes("*")});
  }catch(err){
    await client.query("ROLLBACK").catch(()=>{});
    return NextResponse.json({error:toUserMessage(err,"Database export failed.")},{status:400});
  }finally{client.release();}
}
