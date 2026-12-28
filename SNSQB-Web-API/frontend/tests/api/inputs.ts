import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { ensure, record, type Row } from "./contract";

export type Role = "student" | "peer" | "lecturer";
export type Mode = "read" | "write" | "auth" | "locked";
export type Spec = {path?: Row; query?: Row; body?: Row; file?: "png"; equal?: Row};
export type Plan = { values?: Row; writes?: string[]; overrides?: Record<string,Row> };

export const env = (key: string) => process.env["SNSQB_TEST_" + key];
const path = env("PLAN");
export const plan: Plan = path ? JSON.parse(readFileSync(path,"utf8")) : {};
export const target = env("API_BASE_URL")?.replace(/\/+$/, "") || "https://hieudv.id.vn/api/v1";
export function credentials(role: Role) {
  const prefix = role === "student" ? "" : role.toUpperCase() + "_";
  return {email: env(prefix + "EMAIL"), password: env(prefix + "PASSWORD")};
}
export function hasAccount(role: Role) {
  const {email,password} = credentials(role);
  return !!email && !!password;
}
export function enabled(key: string) {
  // Không nhận wildcard. Cần cả công tắc chung và đúng tên thao tác trong tệp riêng.
  return (env("ALLOW_WRITES") === "1" && Array.isArray(plan.writes) && plan.writes.includes(key));
}
export function values(key:string, role:Role) {
  const result: Row = {
    ...plan.values, ...plan.overrides?.[key],
    tag: "SNSQB-" + randomUUID().slice(0,12),
    since: String(Date.now()-3600000),
    password: credentials(role).password
  };
  // Mật khẩu mới, PIN và OTP chỉ nhận từ biến môi trường, không lưu trong tệp kế hoạch.
  Object.assign(result, {newPassword:env("NEW_PASSWORD"), pin:env("PIN"), newPin:env("NEW_PIN"), otp:env("OTP")});
  return result;
}
export function placeholders(spec:Spec) {
  return [...new Set(Array.from(JSON.stringify(spec).matchAll(/"\$(\w+)"/g), x=>x[1]))];
}
export function fill(spec:Spec, data:Row): Spec {
  function bind(x:unknown):unknown {
    if (typeof x === "string" && x.startsWith("$")) {
      const name=x.slice(1);
      ensure(data[name] != null, "Thiếu " + name);
      return data[name];
    }
    if (Array.isArray(x)) return x.map(bind);
    if (record(x)) return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,bind(v)]));
    return x;
  }
  return bind(spec) as Spec;
}
