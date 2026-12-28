import type { MediaVerifyRequest, MediaVerifyResponse, PresignMediaRequest, PresignMediaResponse } from "../../lib/contracts/v2";
import { api, ApiError, type ApiEnvelope, unwrap } from "../../lib/api";
import type { MediaItem, MediaUploadResponse } from "../social/types";

import { inlinePostVideoLimit, validateImage, validatePostFile } from "./validation";

export type UploadOptions = {
  signal?: AbortSignal;
  onProgress?: (progress: number | undefined) => void;
};

export async function uploadMedia(
  file: File,
  purpose: "POST" | "COMMENT" | "QUESTION" | "AVATAR" | "COVER" | "CHAT",
  options: UploadOptions = {},
): Promise<MediaItem> {
  if (purpose === "COMMENT" || purpose === "AVATAR" || purpose === "COVER") {
    await validateImage(file);
  }
  options.signal?.throwIfAborted();
  const form = new FormData();
  form.append("file", file);
  const uploaded = unwrap(
    await api.post<ApiEnvelope<MediaUploadResponse>>("/medias/upload", form, {
      params: { purpose },
      signal: options.signal,
      onUploadProgress: ({ progress }) => options.onProgress?.(progress),
      // Axios/browser must generate the multipart boundary; never send application/json here.
      headers: { "Content-Type": undefined },
    }),
  );
  if (!uploaded?.url || !uploaded.media_type)
    throw new ApiError(
      "Chưa thể đính kèm tệp vừa tải. Hãy thử tải lại.",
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

export async function uploadPostAttachment(file: File, options: UploadOptions = {}): Promise<MediaItem> {
  await validatePostFile(file);
  options.signal?.throwIfAborted();
  if (!file.type.startsWith("video/") || file.size <= inlinePostVideoLimit)
    return uploadMedia(file, "POST", options);

  const request: PresignMediaRequest = {
    files: [{ file_name: file.name, file_size: file.size, content_type: file.type, purpose: "POST" }],
  };
  const signed = unwrap(await api.post<ApiEnvelope<PresignMediaResponse>>("/medias/presign", request, { signal: options.signal }));
  const upload = signed?.presigned_urls?.[0];
  if (!upload?.object_key || !isHttpsMediaUrl(upload.upload_url) || !isHttpsMediaUrl(upload.public_url))
    throw new ApiError("Chưa thể bắt đầu tải video. Vui lòng thử lại.");

  const result = await fetch(upload.upload_url, {
    method: "PUT",
    signal: options.signal,
    body: file,
    headers: { "Content-Type": file.type },
    credentials: "omit",
    redirect: "error",
  }).catch(() => { throw new ApiError("Không thể tải video. Hãy kiểm tra kết nối rồi thử lại."); });
  if (!result.ok) throw new ApiError("Tải video chưa hoàn tất. Vui lòng thử lại.");

  const verification: MediaVerifyRequest = { urls: [upload.public_url] };
  const verified = unwrap(await api.post<ApiEnvelope<MediaVerifyResponse>>("/medias/verify", verification, { signal: options.signal }));
  if (!Array.isArray(verified?.missing_urls) || verified.missing_urls.length)
    throw new ApiError("Video chưa sẵn sàng để đính kèm. Hãy thử tải lại.");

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
