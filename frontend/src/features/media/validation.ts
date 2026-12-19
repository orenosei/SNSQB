import { ApiError } from "../../lib/api";

export const postImageLimit = 4;
export const staticImageLimit = 4_000_000;
export const inlinePostVideoLimit = 4 * 1024 ** 2;
export const maxPostVideoSize = 100 * 1024 ** 2;
export const evidenceImageLimit = 5 * 1024 ** 2;

function bytesAt(bytes: Uint8Array, offset: number, prefix: number[]) {
  return prefix.every((value, index) => bytes[offset + index] === value);
}

function tag(bytes: Uint8Array, offset: number, value: string) {
  return Array.from(value).every((letter, index) => bytes[offset + index] === letter.charCodeAt(0));
}

function animated(bytes: Uint8Array, png: boolean) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let offset = png ? 8 : 12; offset + 8 <= bytes.length;) {
    const length = view.getUint32(offset + (png ? 0 : 4), !png);
    const name = offset + (png ? 4 : 0);
    if (png ? tag(bytes, name, "acTL") : tag(bytes, name, "ANIM")) return true;
    if (!png && tag(bytes, name, "VP8X") && (bytes[offset + 8] & 0x02)) return true;
    if (png && tag(bytes, name, "IDAT")) return false;
    offset += length + (png ? 12 : 8 + length % 2);
  }
  return false;
}

export async function validateImage(file: File, evidence = false) {
  const limit = evidence ? evidenceImageLimit : staticImageLimit;
  if (!file.size || file.size > limit) {
    throw new ApiError(evidence ? "Ảnh bằng chứng phải lớn hơn 0 và tối đa 5 MiB." : "Ảnh phải lớn hơn 0 và tối đa 4 MB.");
  }
  if (!evidence && ["image/gif", "image/apng"].includes(file.type)) {
    throw new ApiError("Chỉ hỗ trợ ảnh tĩnh PNG, JPEG hoặc WebP.");
  }

  const bytes = new Uint8Array(await (evidence ? file.slice(0, 16) : file).arrayBuffer());
  const png = file.type === "image/png" && bytesAt(bytes, 0, [137, 80, 78, 71, 13, 10, 26, 10]);
  const jpeg = file.type === "image/jpeg" && bytesAt(bytes, 0, [255, 216, 255]);
  const webp = file.type === "image/webp" && tag(bytes, 0, "RIFF") && tag(bytes, 8, "WEBP");
  const gif = evidence && file.type === "image/gif" && (tag(bytes, 0, "GIF87a") || tag(bytes, 0, "GIF89a"));
  if (!(png || jpeg || webp || gif)) {
    throw new ApiError(evidence ? "Chọn ảnh PNG, JPEG, GIF hoặc WebP hợp lệ." : "Chọn ảnh PNG, JPEG hoặc WebP hợp lệ.");
  }
  if (!evidence && (png || webp) && animated(bytes, png)) {
    throw new ApiError("Không hỗ trợ ảnh động.");
  }
}

export function validatePostFile(file: File) {
  if (!file.size) throw new ApiError("Tệp đính kèm trống.");
  if (file.type.startsWith("image/")) return validateImage(file);
  if (file.type.startsWith("video/") && file.size > maxPostVideoSize) {
    throw new ApiError("Video bài viết phải có dung lượng tối đa 100 MiB.");
  }
}
