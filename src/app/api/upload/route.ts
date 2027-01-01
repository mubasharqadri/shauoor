import { NextRequest,NextResponse } from "next/server";
import { getSessionUser } from "@/lib/access";
import { getVolunteerSession } from "@/lib/portalAuth";
import { verifyMedia } from "@/lib/media-validation";
export const runtime="nodejs";
const MAX_UPLOAD_BYTES=2*1024*1024;
export async function POST(req:NextRequest){
  if(!(await getSessionUser())&&!(await getVolunteerSession()))return NextResponse.json({error:"Unauthorized"},{status:401});
  if(Number(req.headers.get("content-length")||0)>MAX_UPLOAD_BYTES+65536)return NextResponse.json({error:"Maximum upload size is 2 MB."},{status:413});
  try{
    const form=await req.formData();
    const file=form.get("file");
    if(!(file instanceof File))return NextResponse.json({error:"No file provided."},{status:400});
    if(file.size>MAX_UPLOAD_BYTES)return NextResponse.json({error:"Maximum upload size is 2 MB."},{status:413});
    const bytes=new Uint8Array(await file.arrayBuffer());
    const mime=verifyMedia(bytes,file.type);
    if(!mime)return NextResponse.json({error:"Unsupported or invalid media file. Use JPEG, PNG, GIF, WebP, MP4 or WebM."},{status:400});
    return NextResponse.json({url:`data:${mime};base64,${Buffer.from(bytes).toString("base64")}`,fileName:file.name,mediaType:mime.startsWith("video/")?"video":"image",storage:"inline"});
  }catch{return NextResponse.json({error:"File upload failed."},{status:400});}
}
