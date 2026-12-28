import { readFileSync } from "node:fs";

// Chỉ đọc snapshot đi kèm. Không gọi Swagger khi chạy test, để tránh thay đổi kỳ vọng âm thầm.
type Schema = {
  $ref?: string; type?: string; properties?: Record<string, Schema>; required?: string[];
  enum?: unknown[]; items?: Schema; minLength?: number; maxLength?: number;
  minimum?: number; maximum?: number; pattern?: string; minItems?: number; maxItems?: number;
};
type Media = { content?: Record<string, { schema?: Schema }> };
type Operation = {
  parameters?: {name: string; in: string; required?: boolean; schema: Schema}[];
  requestBody?: Media; responses: Record<string, Media>;
};
export type Row = Record<string, unknown>;
export const { ops, schemas } = JSON.parse(
  readFileSync(new URL("./contract.json", import.meta.url), "utf8")
) as {ops: Record<string, Operation>; schemas: Record<string, Schema>};

export function ensure(condition: unknown, note: string): asserts condition {
  // Không đưa mật khẩu, token, URL ký sẵn hay nội dung phản hồi vào báo cáo lỗi.
  if (!condition) throw new Error(note);
}
export function record(value: unknown): value is Row {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
export function resolve(s: Schema): Schema {
  if (!s.$ref) return s;
  const model = schemas[s.$ref.split("/").pop()!];
  ensure(model, "Không tìm thấy schema " + s.$ref);
  return model;
}
export function schemaOf(media?: Media) {
  return Object.values(media?.content ?? {})[0]?.schema;
}

// Kiểm tra kiểu, enum và các trường lồng nhau. Trường tùy chọn của DTO có thể trả null.
// Ràng buộc định lượng của input được kiểm tra trước khi gửi, không dùng để suy đoán output.
export function validate(s: Schema, value: unknown, path: string, input = false) {
  const model = resolve(s);
  const kind = model.type ?? (model.properties ? "object" : undefined);
  const message = path + " sai kiểu hoặc vi phạm hợp đồng " + (kind ?? "");
  if (model.enum) ensure(model.enum.includes(value), path + " sai enum");
  if (kind === "object") {
    ensure(record(value), message);
    for (const field of model.required ?? []) {
      ensure(value[field] != null, path + "." + field + " bắt buộc");
    }
    const fields = model.properties ?? {};
    if (!input && Object.keys(fields).length) {
      ensure(Object.keys(fields).some(k => Object.hasOwn(value, k)), path + " không có trường nào đúng DTO");
    }
    for (const [k, item] of Object.entries(value)) {
      if (input && model.properties) ensure(Object.hasOwn(fields, k), path + "." + k + " không có trong DTO");
      if (fields[k] && item != null) validate(fields[k], item, path + "." + k, input);
    }
  } else if (kind === "array") {
    ensure(Array.isArray(value), message);
    if (input) ensure(value.length >= (model.minItems ?? 0) && value.length <= (model.maxItems ?? Infinity), message);
    if (model.items) value.forEach((x, i) => validate(model.items!, x, path + "[" + i + "]", input));
  } else if (kind === "integer" || kind === "number") {
    ensure(typeof value === "number" && Number.isFinite(value) && (kind !== "integer" || Number.isInteger(value)), message);
    if (input) ensure(value >= (model.minimum ?? -Infinity) && value <= (model.maximum ?? Infinity), message);
  } else if (kind === "string") {
    ensure(typeof value === "string", message);
    if (input) {
      ensure(value.length >= (model.minLength ?? 0) && value.length <= (model.maxLength ?? Infinity), message);
      if (model.pattern) ensure(new RegExp(model.pattern).test(value), message);
    }
  } else if (kind === "boolean") ensure(typeof value === "boolean", message);
}

export function contract(key: string) {
  const op = ops[key];
  ensure(op, "Không thấy operation " + key);
  // Snapshot chỉ có 409 cho hủy lịch xóa. Kiểm tra 200 theo mô tả, cần xác nhận trên server thật.
  const cancel = key === "DELETE /users/me/deletion";
  const status = cancel ? 200 : Number(Object.keys(op.responses).find(code => code.startsWith("2")));
  ensure(status, "Thiếu HTTP thành công: " + key);
  const envelope = cancel ? { $ref: "#/components/schemas/GlobalResponseAccountDeletionResponse" }
    : schemaOf(op.responses[status]);
  const data = key === "POST /report/evidence"
    ? { type: "object", properties: {key: {type: "string"}}, required: ["key"] }
    : envelope && resolve(envelope).properties?.data;
  return { status, data, empty: envelope?.$ref?.endsWith("/GlobalResponseVoid"), op };
}

export function checkStream(text: string) {
  // SSE có thể chứa heartbeat. Chỉ dòng data: mới chứa JSON nghiệp vụ.
  let done = false;
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith("data:")) continue;
    const event: unknown = JSON.parse(line.slice(5));
    ensure(record(event) && !done, "Sai thứ tự SSE");
    ensure(event.type === "proposal" || event.type === "complete", "AI trả lỗi hoặc sự kiện không hợp lệ");
    ensure(record(event.data), "Thiếu dữ liệu sự kiện AI");
    done = event.type === "complete";
  }
  ensure(done, "Luồng AI kết thúc thiếu complete");
}

export function checkData(key: string, envelope: unknown, equal: Row = {}): Row {
  ensure(record(envelope) && ["1000","0000"].includes(String(envelope.code)) && typeof envelope.code === "string",
    key + " thiếu mã thành công");
  const {data, empty} = contract(key);
  if (empty && envelope.data == null) return {};
  ensure(data && envelope.data != null, key + " thiếu data");
  validate(data, envelope.data, "data");
  const out = record(envelope.data) ? envelope.data : {value: envelope.data};
  for (const [field, expected] of Object.entries(equal)) {
    ensure(out[field] === expected, key + " trả sai " + field);
  }
  // DTO không luôn khai báo required. Kiểm tra thêm các trường phân trang và kết quả cốt lõi.
  const shape = resolve(data).properties ?? {};
  for (const name of ["items","contents","entries","saved_searches","devices","reports","questions","presigned_urls"]) {
    if (shape[name]?.type === "array") ensure(Array.isArray(out[name]), key + " thiếu " + name);
  }
  for (const name of ["access_token","download_url","upload_url","object_key"]) {
    if (shape[name]) ensure(typeof out[name] === "string" && out[name].length > 0, key + " thiếu " + name);
  }
  if (shape.unread_count) ensure(Number.isInteger(out.unread_count) && Number(out.unread_count) >= 0, "Sai số chưa đọc");
  if (key.endsWith("/rate")) ensure(Number(out.new_avg_rating) >= 0 && Number(out.new_avg_rating) <= 4, "Điểm ngoài 0..4");
  if (key.endsWith("/answer")) ensure(typeof out.is_correct === "boolean", "Thiếu kết quả chấm");
  if (key === "POST /medias/verify") ensure(Array.isArray(out.missing_urls) && !out.missing_urls.length, "Media không tồn tại");
  return out;
}
