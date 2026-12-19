import type { MediaVerifyRequest, MediaVerifyResponse, PresignMediaRequest, PresignMediaResponse } from "../../lib/contracts/v2";
import { api, ApiError, type ApiEnvelope, unwrap } from "../../lib/api";
import type { MediaItem, MediaUploadResponse } from "../social/types";

export async function uploadMedia(
  file: File,
  purpose: "POST" | "COMMENT" | "QUESTION" | "AVATAR" | "COVER" | "CHAT",
): Promise<MediaItem> {
  const form = new FormData();
  form.append("file", file);
  const uploaded = unwrap(
    await api.post<ApiEnvelope<MediaUploadResponse>>("/medias/upload", form, {
      params: { purpose },
      // Axios/browser must generate the multipart boundary; never send application/json here.
      headers: { "Content-Type": undefined },
    }),
  );
  if (!uploaded?.url || !uploaded.media_type)
    throw new ApiError(
      "Máy chủ chưa trả về đường dẫn hoặc loại tệp đã tải lên.",
    );
  return {
    key: uploaded.object_key,
    url: uploaded.url,
    type: uploaded.media_type,
    size: uploaded.file_size,
    width: uploaded.width,
    height: uploaded.height,
    name: file.name,
  };
}

const inlinePostVideoLimit = 4 * 1024 ** 2;
const maxPostVideoSize = 100 * 1024 ** 2;

export async function uploadPostAttachment(file: File): Promise<MediaItem> {
  if (!file.type.startsWith("video/") || file.size <= inlinePostVideoLimit)
    return uploadMedia(file, "POST");
  if (file.size > maxPostVideoSize)
    throw new ApiError("Video bài viết phải có dung lượng tối đa 100 MiB.");

  const request: PresignMediaRequest = {
    files: [{ file_name: file.name, file_size: file.size, content_type: file.type, purpose: "POST" }],
  };
  const signed = unwrap(await api.post<ApiEnvelope<PresignMediaResponse>>("/medias/presign", request));
  const upload = signed?.presigned_urls?.[0];
  if (!upload?.object_key || !isHttpsMediaUrl(upload.upload_url) || !isHttpsMediaUrl(upload.public_url))
    throw new ApiError("Máy chủ chưa cấp URL tải video hợp lệ.");

  const result = await fetch(upload.upload_url, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type },
    credentials: "omit",
    redirect: "error",
  }).catch(() => { throw new ApiError("Không thể kết nối kho lưu trữ để tải video."); });
  if (!result.ok) throw new ApiError("Kho lưu trữ chưa nhận được video. Vui lòng thử lại.");

  const verification: MediaVerifyRequest = { urls: [upload.public_url] };
  const verified = unwrap(await api.post<ApiEnvelope<MediaVerifyResponse>>("/medias/verify", verification));
  if (!Array.isArray(verified?.missing_urls) || verified.missing_urls.length)
    throw new ApiError("Máy chủ chưa xác minh được video đã tải.");

  return { key: upload.object_key, url: upload.public_url, type: "VIDEO", size: file.size, name: file.name };
}

function isHttpsMediaUrl(value?: string): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}
