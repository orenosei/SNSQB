import { test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";
import { checkData, checkStream, contract, ensure, schemaOf, validate, type Row } from "./contract";
import { credentials, type Role, type Spec } from "./inputs";

export type Client = { http: APIRequestContext; base: string; token?: string; id?: number };
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");

export async function call(client: Client, key: string, spec: Spec = {}, negative?: number, errorCode?:string, annotate = true) {
  const {status,op} = contract(key);
  const [method, pattern] = key.split(" ");
  const route = pattern.replace(/\{(\w+)\}/g, (_, name:string) => {
    const v = spec.path?.[name];
    ensure(v != null && /^[A-Za-z0-9_-]+$/.test(String(v)), key + " thiếu hoặc sai " + name);
    return encodeURIComponent(String(v));
  });
  // Kiểm tra cả path và query trước khi gửi. Không đưa dữ liệu nhạy cảm vào URL.
  for (const p of op.parameters ?? []) {
    const v = (p.in === "path" ? spec.path : spec.query)?.[p.name];
    if (v == null) ensure(!p.required, "Thiếu tham số " + p.name);
    else validate(p.schema, p.schema.type === "array" ? [v] : v, p.name, true);
  }
  const bodySchema = schemaOf(op.requestBody);
  if (!negative && bodySchema && !spec.file && key !== "POST /auth/refresh") {
    validate(bodySchema, spec.body, "request", true);
  }
  const stream = route.endsWith("/stream");
  const headers: Record<string,string> = {Accept:stream ? "text/event-stream" : "application/json"};
  if (client.token) headers.Authorization = "Bearer " + client.token;
  // Không tự đi theo redirect, không retry lệnh ghi. Vô hiệu hóa trace trong project api-real.
  // Chỉ ghi mẫu đã che. URL, email, mật khẩu, cookie, PIN và nội dung người dùng không vào báo cáo.
  const input=JSON.stringify({path:spec.path,query:spec.query,body:spec.body,file:spec.file},(k,v)=>{
    if (typeof v!=="string" || v.trim().length===0 || ["platform","type","period","visibility","status"].includes(k)) return v;
    return "<"+k+">";
  });
  const note={type:"HTTP",description:JSON.stringify([key+" "+input,"HTTP "+(negative??status)+(errorCode?" · "+errorCode:""),"Chưa nhận phản hồi"])};
  if (annotate) test.info().annotations.push(note);
  const r = await client.http.fetch(client.base + route, {
    method, headers, maxRedirects: 0, timeout: stream ? 90000 : 20000,
    params: Object.fromEntries(Object.entries(spec.query ?? {}).map(([k,v])=>[k,String(v)])),
    ...(spec.file ? {multipart:{file:{name:"qa.png", mimeType:"image/png", buffer:png}}} : {data:spec.body})
  }).catch((e:unknown)=>{
    const reason = String(e).match(/ENOTFOUND|EACCES|ETIMEDOUT|ECONNREFUSED|ECONNRESET|Timeout/)?.[0] ?? "lỗi kết nối";
    throw new Error(key+" · "+reason);
  });
  try {
    const payload:unknown = r.headers()["content-type"]?.includes("json") ? await r.json().catch(()=>null) : null;
    const code = payload && typeof payload==="object" && "code" in payload ? String(payload.code) : "";
    const actual = "HTTP "+r.status()+(/^\d+$/.test(code)?" · "+code:"");
    note.description=JSON.stringify([key+" "+input,"HTTP "+(negative??status)+(errorCode?" · "+errorCode:""),actual]);
    if(key==="GET /games/prediction/active-session" && ((r.status()===200 && code==="9994") || r.status()===404)){
      test.skip(true,"Không có phiên đang mở. "+actual);
    }
    const expected = negative ?? status;
    ensure(r.status() === expected, key + ": HTTP " + r.status() + ", cần " + expected);
    if (negative) {
      ensure(!["1000","0000"].includes(code),"HTTP lỗi nhưng mã nghiệp vụ thành công");
      if(errorCode) ensure(code===errorCode,"Sai mã lỗi nghiệp vụ");
      return {};
    }
    if (status === 204) {
      ensure((await r.body()).length === 0, "HTTP 204 phải có body rỗng");
      return {};
    }
    const mime = r.headers()["content-type"] ?? "";
    if (stream) {
      ensure(mime.includes("text/event-stream"), "Sai Content-Type của SSE");
      checkStream(await r.text());
      return {};
    }
    ensure(mime.includes("json"), key + " cần JSON");
    const data: Row = checkData(key, payload, spec.equal);
    if (key === "POST /auth/login" || key === "POST /auth/refresh") {
      // Phiên Web truyền refresh token thông qua cookie, không trả trong JSON.
      ensure(data.refresh_token == null, "Lộ refresh token trong JSON Web");
      const cookies = r.headersArray().filter(h => h.name.toLowerCase() === "set-cookie");
      ensure(cookies.some(h => /;\s*HttpOnly/i.test(h.value) && /;\s*Secure/i.test(h.value) &&
        /SameSite=Strict/i.test(h.value)), "Thiếu cookie Web HttpOnly/Secure/SameSite=Strict");
    }
    return data;
  } finally {
    await r.dispose();
  }
}

export async function login(c:Client, role:Role) {
  const account=credentials(role);
  const auth=await call(c,"POST /auth/login",{body:{...account,platform:"WEB",device_id:randomUUID()}});
  c.token=String(auth.access_token);
  ensure(Number.isSafeInteger(auth.user_id), "Thiếu user_id");
  c.id=Number(auth.user_id);
  await identify(c,role);
}
export async function identify(c:Client, role:Role) {
  await call(c,"GET /users/me",{equal:{user_id:c.id,role:role === "lecturer" ? "LECTURER":"STUDENT"}});
}
export async function logout(c:Client, annotate = true) {
  if (!c.token) return;
  await call(c,"POST /auth/logout", {}, undefined, undefined, annotate);
  c.token=undefined;
}
