import { test, need, label } from "./runner";
import { ops, ensure } from "./contract";
import { call } from "./client";

// Chỉ thử 401 trên GET có 401 được công bố và không cần ID tài nguyên riêng.
// Dùng context sạch hoàn toàn để không vô tình gửi cookie đã đăng nhập.
for (const [key,op] of Object.entries(ops)) {
  if (!key.startsWith("GET ") || !op.responses[401] || op.parameters?.some(p=>p.required) || key==="GET /comments") continue;
  test(label+"401 · "+key, async ({api,request})=>{
    await call({base:api.base,http:request},key,{},401);
  });
}

test(label+"Hai sinh viên có hồ sơ độc lập",async ({api})=>{
  need("student");
  need("peer");
  const first=await api.get("student");
  const second=await api.get("peer");
  ensure(first.id !== second.id,"Trùng tài khoản sinh viên");
  await call(first,"GET /users/{userId}",{path:{userId:second.id},equal:{user_id:second.id}});
  await call(second,"GET /users/{userId}",{path:{userId:first.id},equal:{user_id:first.id}});
});


// Các trường hợp xung đột quan sát được trực tiếp trên Swagger ngày 28/12/2026.
for(const [id,key,query] of [
  ["PT-01","GET /games/my-predictions",{after:1050,before:42}],
  ["PT-02","GET /games/leaderboard",{period:"SEMESTER",anchor_user_id:42,after:20}],
  ["PT-03","GET /lecturer/exams/my-exams",{after:10,before:1}],
  ["PT-04","GET /lecturer/sessions/reviewable",{after:10,before:1}]
] as const) {
  test(label+id+" · Từ chối con trỏ xung đột "+key,async({api})=>{
    const role=key.includes("/lecturer/")?"lecturer":"student";
    need(role);
    await call(await api.get(role),key,{query},400,"1004");
  });
}
test(label+"PQ-01 · Giảng viên không được chọn kỳ ở danh sách lớp chung",async({api})=>{
  need("lecturer");
  await call(await api.get("lecturer"),"GET /lecturer/course-classes",{query:{semester_id:1}},403,"1009");
});
