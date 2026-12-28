import type { Reporter, TestCase, TestResult } from "@playwright/test/reporter";
import { mkdirSync, writeFileSync } from "node:fs";

const explanations: Record<string, string> = {
  "POST /auth/login": "Đăng nhập để lấy token dùng cho các yêu cầu tiếp theo.",
  "GET /users/me": "Dùng token vừa nhận để kiểm tra ID và vai trò của tài khoản đã đăng nhập.",
  "POST /auth/logout": "Đăng xuất để kết thúc phiên kiểm thử.",
  "GET /games/prediction/game-1/classes": "Lấy danh sách lớp học phần mà sinh viên có thể chọn để dự đoán số người nộp bài ngày mai.",
  "POST /games/prediction/participants": "Gửi mã lớp và số sinh viên dự đoán sẽ nộp bài ngày mai.",
  "POST /games/prediction/approved-questions": "Sinh viên dự đoán 1 câu AI và 2 câu do người viết được duyệt.",
  "POST /sessions/propose": "Sinh viên nộp 3 câu hỏi với mức tự tin 3 trên 4.",
  "POST /games/prediction/bank-size": "Sinh viên dự đoán ngân hàng cuối kỳ có 24 câu.",
  "GET /games/error-reports": "Giảng viên xem câu hỏi đang chờ xử lý báo lỗi.",
  "GET /games/error-reports/counts": "Giảng viên đếm phiếu theo trạng thái.",
  "GET /games/error-reports/mine": "Sinh viên xem báo lỗi đã gửi.",
  "GET /games/error-reports/{questionId}": "Giảng viên xem chi tiết câu hỏi và các phiếu.",
  "POST /games/error-reports/{questionId}/review": "Giảng viên từ chối phiếu báo lỗi.",
  "PUT /questions/{questionId}/report": "Sinh viên gửi hoặc cập nhật báo lỗi câu hỏi.",
  "GET /games/prediction/active-session": "Sinh viên xem phiên phán đoán AI đang mở.",
  "POST /games/prediction/submit": "Sinh viên chọn câu hỏi do AI tạo và nộp dự đoán.",
};

// Reporter đọc những trường đã che ở client.ts. Không lưu header, cookie hoặc body phản hồi.
export default class Report implements Reporter {
  private lines:string[]=[];
  private counts={pass:0,fail:0,skip:0};
  onTestEnd(t:TestCase,r:TestResult) {
    const status=r.status==="passed"?"pass":r.status==="skipped"?"skip":"fail";
    this.counts[status]++;
    const verdict={pass:"Đạt",skip:"Bỏ qua",fail:"Không đạt"}[status];
    const steps=r.annotations.filter(a=>a.type==="HTTP").map(a=>JSON.parse(a.description!) as string[]);
    const reason=r.annotations.find(a=>a.type==="skip")?.description;
    const err=r.error?.message?.split("\n")[0]?.slice(0,160);
    const lines=["## "+t.title,""];
    for (const [input, expected, actual] of steps) {
      const operation = input.split(" ", 2).join(" ");
      const purpose = explanations[operation];
      const invalid = expected.startsWith("HTTP 400");
      const description = invalid && /^\[LIVE\] G[2-6]-/.test(t.title)
        ? "Gửi dữ liệu sai để kiểm tra máy chủ từ chối yêu cầu với HTTP 400."
        : invalid && operation === "POST /games/prediction/participants"
        ? "Kiểm tra máy chủ từ chối dữ liệu dự đoán không hợp lệ trong kịch bản này."
        : invalid && operation === "POST /auth/login"
        ? "Gửi thông tin đăng nhập không hợp lệ để kiểm tra máy chủ từ chối yêu cầu."
        : purpose;
      if (description) lines.push(`### ${description}`, "");
      const result = actual.endsWith(" · 1000") ? actual + " (máy chủ báo thành công)" : actual;
      lines.push("- Input · "+input,"- Mong đợi · "+expected,"- Thực tế · "+result,"");
    }
    if(reason) lines.push("- Lý do · "+reason);
    if(err) lines.push("- Lỗi · "+err);
    lines.push("- Kết quả · "+verdict+" ("+r.duration+" ms)","");
    console.log(lines.join("\n"));
    this.lines.push(...lines);
  }
  onEnd(){
    if (!this.lines.length) return;
    const {pass,fail,skip}=this.counts;
    const summary=pass+" đạt, "+fail+" không đạt, "+skip+" bỏ qua";
    mkdirSync("test-results-api",{recursive:true});
    writeFileSync("test-results-api/report.md",["# SNSQB · Kiểm thử API",new Date().toISOString(),"",summary,"",...this.lines].join("\n"));
    console.log("test-results-api/report.md · "+summary);
  }
}
