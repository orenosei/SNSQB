import { randomUUID } from "node:crypto";
import { test, label, need } from "./runner";
import { call } from "./client";
import { enabled, env } from "./inputs";
import { ensure } from "./contract";

// Luồng kiểm tra hai chủ thể. Chỉ thao tác trên bài vừa tạo, không lấy bài cũ từ bảng tin.
test(label+"BV-01 · Tạo bài riêng tư, đọc, kiểm tra quyền, sửa và xóa",async({api})=>{
  test.setTimeout(150000);
  need("student"); need("peer");
  test.skip(!enabled("FLOW private-post"),"Cần cho phép FLOW private-post");
  const owner=await api.get("student"), other=await api.get("peer");
  ensure(owner.id!==other.id,"Trùng hai sinh viên");
  const content="QA "+randomUUID(), visibility="ONLY_ME";
  const post=await call(owner,"POST /posts",{body:{content,visibility,post_type:"SOCIAL_POST"}});
  ensure(Number.isSafeInteger(post.post_id),"Không nhận được ID bài mới");
  const path={id:post.post_id};
  try {
    await call(owner,"GET /posts/{id}",{path,equal:{content,visibility}});
    await call(other,"GET /posts/{id}",{path},403);
    await call(other,"PUT /posts/{id}",{path,body:{content:"QA",visibility}},403);
    await call(owner,"GET /posts/{id}",{path,equal:{content}});
    const edited=content+" sửa";
    await call(owner,"PUT /posts/{id}",{path,body:{content:edited,visibility}});
    await call(owner,"GET /posts/{id}",{path,equal:{content:edited}});
  } finally { await call(owner,"DELETE /posts/{id}",{path}); }
  await call(owner,"GET /posts/{id}",{path},404);
});

test(label+"HT-01 · Mở kho ẩn rồi khóa lại",async({api})=>{
  need("student");
  const pin=env("PIN");
  test.skip(!enabled("FLOW hidden-chat") || !pin,"Cần PIN và quyền FLOW hidden-chat");
  const c=await api.get("student");
  await call(c,"POST /conversations/hidden/unlock",{body:{pin}});
  try { await call(c,"GET /conversations/hidden"); }
  finally { await call(c,"POST /conversations/hidden/lock"); }
  await call(c,"GET /conversations/hidden",{},403);
});

test(label+"TL-01 · Giảng viên khởi tạo video, xem tiến độ, xin URL và hủy",async({api})=>{
  need("lecturer");
  test.skip(!enabled("FLOW video"),"Cần quyền FLOW video");
  const c=await api.get("lecturer"), id=randomUUID();
  const path={id};
  try {
    await call(c,"PUT /lecturer/medias/lecture-uploads/{id}",{path,body:{
      file_name:"qa.mp4",content_type:"video/mp4",file_size:1048576
    },equal:{id}});
    await call(c,"GET /lecturer/medias/lecture-uploads/{id}",{path,equal:{id}});
    await call(c,"POST /lecturer/medias/lecture-uploads/{id}/parts/{number}",{path:{id,number:1}});
  } finally { await call(c,"DELETE /lecturer/medias/lecture-uploads/{id}",{path}); }
});

