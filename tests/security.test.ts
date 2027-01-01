import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { hashPassword,verifyPassword,validateNewPassword,isLegacyDemoPassword } from "../src/lib/crypto";
import { jwtSecret,signErpToken,verifyErpToken,signPortalToken,verifyPortalToken,credentialStamp,credentialMatches } from "../src/lib/jwt";
import { mutationOriginAllowed } from "../src/lib/request-security";
import { verifyMedia } from "../src/lib/media-validation";
import { secureDatabaseUrl } from "../src/db";

test("password digest rejects malformed scrypt and default credentials for new accounts",()=>{
  const pw="Unique-test-passphrase";
  const hash=hashPassword(pw);assert.ok(verifyPassword(pw,hash));assert.notEqual(hash,hashPassword(pw));
  assert.equal(verifyPassword("wrong",hash),false);
  assert.equal(verifyPassword(pw,"scrypt$AA==$AA=="),false);
  assert.equal(verifyPassword(pw,hash+"$junk"),false);
  assert.equal(verifyPassword("x".repeat(257),hash),false);
  assert.equal(isLegacyDemoPassword("Unique-test-passphrase"),false);assert.throws(()=>validateNewPassword("too-short"));
});
test("JWT requires private secret, isolates ERP and portal audiences, validates credential stamp",async()=>{
  delete process.env.JWT_SECRET;assert.throws(jwtSecret);
  process.env.JWT_SECRET=randomBytes(48).toString("hex");
  const h=hashPassword("Unique-test-passphrase"), claims={sessionId:"test-jti",credentialStamp:credentialStamp(h)};
  const erp=await signErpToken({userId:1,email:"test@example.invalid",fullName:"Test",roleId:1,roleName:"Admin",permissions:["*"]},claims);
  assert.equal((await verifyErpToken(erp))?.sessionId,"test-jti");assert.equal(await verifyPortalToken(erp),null);
  const donor=await signPortalToken({portalType:"donor",id:1,email:"test@example.invalid",name:"Test"},claims);
  assert.equal(await verifyErpToken(donor),null);assert.equal((await verifyPortalToken(donor))?.portalType,"donor");
  assert.ok(credentialMatches(claims.credentialStamp,h));assert.ok(!credentialMatches(claims.credentialStamp,hashPassword("other-passphrase")));
  assert.equal(await verifyErpToken(erp+"x"),null);
});
test("cross-origin/sibling mutations fail; remote PostgreSQL TLS is verified",()=>{
  const r=(origin:string,site:string)=>new Request("https://erp.example/api/test",{method:"POST",headers:{origin,"sec-fetch-site":site}});
  assert.ok(mutationOriginAllowed(r("https://erp.example","same-origin")));
  assert.ok(!mutationOriginAllowed(r("https://evil.example","cross-site")));
  assert.ok(!mutationOriginAllowed(r("https://other.example","same-site")));
  assert.equal(new URL(secureDatabaseUrl("postgresql://u:p@remote.example/db?sslmode=require")).searchParams.get("sslmode"),"verify-full");
  assert.throws(()=>secureDatabaseUrl("postgresql://u:p@remote.example/db?sslmode=disable"));
});
test("media signatures reject SVG/HTML and mismatched MIME type",()=>{
  assert.equal(verifyMedia(new Uint8Array([255,216,255]),"image/jpeg"),"image/jpeg");
  assert.equal(verifyMedia(new TextEncoder().encode("<svg/onload=alert(1)>"),"image/svg+xml"),null);
  assert.equal(verifyMedia(new TextEncoder().encode("<html>"),"image/png"),null);
});
