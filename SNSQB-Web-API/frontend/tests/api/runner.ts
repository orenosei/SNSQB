import { test as base, request } from "@playwright/test";
import { ensure, ops, type Row } from "./contract";
import { call, identify, login, logout, type Client } from "./client";
import { enabled, env, fill, hasAccount, placeholders, target, values, type Mode, type Role, type Spec } from "./inputs";


type Pool = { base:string; get:(role:Role)=>Promise<Client> };
export const test = base.extend<Record<never, never>, { api: Pool }>({
  // Mỗi worker giữ riêng cookie và token của từng vai trò. Không dùng chung phiên giữa hai sinh viên.
  api: [async ({}, use) => {
    const url = target;
    const parsed = new URL(url);
    ensure(parsed.protocol === "https:" || ["localhost","127.0.0.1"].includes(parsed.hostname), "Cần HTTPS");
    ensure(!parsed.username && !parsed.password && !parsed.search && !parsed.hash, "Base URL không hợp lệ");
    const cache = new Map<Role, Client>();
    async function get(role:Role) {
      const existing = cache.get(role);
      if (existing) return existing;
      const c: Client = {http:await request.newContext(), base:url};
      try {
        await login(c,role);
        cache.set(role,c);
        return c;
      } catch (e) {
        await c.http.dispose();
        throw e;
      }
    }
    try {
      await use({base:url,get});
    } finally {
      const results = await Promise.allSettled([...cache.values()].map(async c=>{
        try { await logout(c, false); } finally { await c.http.dispose(); }
      }));

      for (const r of results) if (r.status === "rejected") throw r.reason;
    }
  }, {scope:"worker"}]
});

export const label = "[LIVE] ";

export function need(role:Role) {
  test.skip(!hasAccount(role), "Thiếu thông tin đăng nhập: " + role);
}
export function scenario(key:string, role:Role, mode:Mode, spec:Spec={}, title?:string) {
  const id="API-"+String(Object.keys(ops).indexOf(key)+1).padStart(3,"0");
  ensure(ops[key],"Sai tên API " + key);
  test(label + (title ? title + " · " : "") + id + " " + key + " · " + role, async ({api,request: http}) => {
    test.setTimeout(120000);
    need(role);
    if (mode === "write") {
      test.skip(!enabled(key), "Chưa bật thao tác ghi riêng cho " + key);
      if (key === "DELETE /users/me" || key === "POST /auth/change-password") {
        test.skip(env("DISPOSABLE_ACCOUNT") !== "1", "Chỉ dùng tài khoản bỏ được");
      }
    }
    if (mode === "auth") {
      // Dùng context mới để refresh/logout không ảnh hưởng ca sau.
      const c: Client = {base:api.base,http};
      try {
        await login(c,role);
        if (key === "POST /auth/refresh") {
          const fresh=await call(c,key);
          c.token=String(fresh.access_token);
          await identify(c,role);
        }
      } finally { await logout(c); }
      return;
    }
    const data: Row = values(key,role);
    const names=placeholders(spec);
    if (key === "GET /games/error-reports/{questionId}" && data.questionId == null) {
      const lecturer = await api.get("lecturer");
      const groups = await call(lecturer, "GET /games/error-reports", { query: { page: 0, status: "PENDING" } });
      if (Array.isArray(groups.items)) {
        data.questionId = groups.items.find(item => Number.isSafeInteger(item?.question_id))?.question_id;
      }
    }
    const missing=names.filter(n=>n!=="me" && data[n]==null && !(n==="peerId" && hasAccount("peer")) && !(n==="studentId" && hasAccount("student")));
    test.skip(missing.length>0,"Thiếu fixture: "+missing.join(", "));
    const c=await api.get(role);
    data.me=c.id;
    if (names.includes("peerId")) {
      data.peerId ??= (await api.get("peer")).id;
      ensure(data.peerId !== c.id,"Hai tài khoản phải khác nhau");
    }
    if (names.includes("studentId")) data.studentId ??= (await api.get("student")).id;
    const input=fill(spec,data);
    // Phiên mới chưa mở PIN phải bị từ chối. Nhánh thành công nằm trong luồng mở và khóa lại.
    if (mode === "locked") {
      const fresh:Client={base:api.base,http};
      try { await login(fresh,role); await call(fresh,key,input,403); }
      finally { await logout(fresh); }
      return;
    }
    if(key==="DELETE /users/me") {
      // Không đụng tới lịch xóa có từ trước. Hủy ngay yêu cầu vừa tạo trong finally.
      const state = await call(c,"GET /users/me/deletion");
      ensure(state.can_cancel===false,"Tài khoản đã có yêu cầu xóa");
      try { await call(c,key,input); }
      finally { await call(c,"DELETE /users/me/deletion",{equal:{can_cancel:false}}); }
      return;
    }
    await call(c,key,input);
  });
}
