export function mutationOriginAllowed(req:Request):boolean {
  if(["GET","HEAD","OPTIONS"].includes(req.method))return true;
  const site=req.headers.get("sec-fetch-site");
  if(site==="cross-site"||site==="same-site")return false;
  const origin=req.headers.get("origin");
  if(!origin)return !site||site==="same-origin"||site==="none";
  try{return new URL(origin).origin===new URL(req.url).origin;}catch{return false;}
}
