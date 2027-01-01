const MAX_CENTS=99_999_999_999_999;
export function moneyCents(input:unknown,label="Amount",positive=false):number {
  if(input===null||input===undefined||input==="")input=0;
  if(typeof input!=="string"&&typeof input!=="number")throw new Error(label+" must be a decimal amount.");
  const value=Number(input), cents=Math.round(value*100);
  if(!Number.isFinite(value)||value<0||Math.abs(value*100-cents)>0.001||!Number.isSafeInteger(cents)||cents>MAX_CENTS||(positive&&cents===0))throw new Error(label+" must be a valid "+(positive?"positive":"nonnegative")+" amount with at most two decimal places.");
  return cents;
}
export function validDate(input:unknown,label="Date"):string {
  const s=String(input??"");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s+"T00:00:00Z"))||new Date(s+"T00:00:00Z").toISOString().slice(0,10)!==s)throw new Error(label+" must be a valid YYYY-MM-DD date.");
  return s;
}
export function validMonth(input:unknown):string {
  const s=String(input??"");
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(s))throw new Error("Month must be YYYY-MM.");
  return s;
}
export function today():string {return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Karachi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
