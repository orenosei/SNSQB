import { randomUUID } from "node:crypto";
import { test, label, need } from "./runner";
import { call, login, logout, type Client } from "./client";
import { env } from "./inputs";
import { ensure, type Row } from "./contract";

// DN-01..03 kiểm tra phiên thật. Hàm login xác nhận ID và vai trò qua GET /users/me.
// Tách từng người để lỗi đăng nhập của một người không chặn các ca còn lại.
for(const [i,role] of (["student","peer","lecturer"] as const).entries()) {
  test(label+"DN-0"+(i+1)+" · Đăng nhập và đối chiếu hồ sơ "+role,async({api,request})=>{
    need(role);
    const c:Client={base:api.base,http:request};
    try {
      await login(c,role);
      ensure(c.token && c.id,"Thiếu phiên hoặc ID sau đăng nhập");
    } finally { await logout(c); }
  });
}

// Các ca sai dữ liệu dùng tên miền dành riêng cho ví dụ. Không thử mật khẩu trên tài khoản thật.
// undefined được JSON bỏ hẳn, khác với null và chuỗi rỗng.
const invalid: [string,Row,string?][]=[
  ["Email rỗng",{email:""},"1002"],
  ["Mật khẩu rỗng",{password:""},"1002"],
  ["Email và mật khẩu đều rỗng",{email:"",password:""},"1002"],
  ["Email toàn khoảng trắng",{email:"   "}],
  ["Mật khẩu toàn khoảng trắng",{password:"   "}],
  ["Thiếu email",{email:undefined}],
  ["Thiếu mật khẩu",{password:undefined}],
  ["Thiếu mã thiết bị",{device_id:undefined}],
  ["Thiếu nền tảng",{platform:undefined}],
  ["Mã thiết bị rỗng",{device_id:""}],
  ["Email null",{email:null}],
  ["Mật khẩu null",{password:null}],
  ["Nền tảng null",{platform:null}],
  ["Email sai định dạng",{email:"sai-dinh-dang"}],
  ["Email là mảng",{email:[]}],
  ["Mật khẩu là object",{password:{}}],
  ["Nền tảng ngoài enum",{platform:"NOKIA"},"1003"]
];
for (const [index,[title,change,code]] of invalid.entries()) {
  const id="DN-"+String(index+4).padStart(2,"0");
  test(label+id+" · "+title,async({api,request})=>{
    test.skip(env("VALIDATION")!=="1","Bật SNSQB_TEST_VALIDATION=1 để kiểm tra đầu vào");
    const body={email:"qa@example.invalid", password:"invalid-input", device_id:randomUUID(),platform:"WEB",...change};
    await call({http:request,base:api.base},"POST /auth/login",{body},400,code);
  });
}
