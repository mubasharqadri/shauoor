export function verifyMedia(bytes:Uint8Array,mime:string):string|null {
  const has=(offset:number,signature:number[])=>bytes.length>=offset+signature.length&&signature.every((v,i)=>bytes[offset+i]===v);
  const ascii=(offset:number,s:string)=>has(offset,[...s].map(c=>c.charCodeAt(0)));
  if(mime==="image/jpeg"&&has(0,[255,216,255]))return mime;
  if(mime==="image/png"&&has(0,[137,80,78,71,13,10,26,10]))return mime;
  if(mime==="image/gif"&&(ascii(0,"GIF87a")||ascii(0,"GIF89a")))return mime;
  if(mime==="image/webp"&&ascii(0,"RIFF")&&ascii(8,"WEBP"))return mime;
  if(mime==="video/mp4"&&ascii(4,"ftyp"))return mime;
  if(mime==="video/webm"&&has(0,[26,69,223,163]))return mime;
  return null;
}
