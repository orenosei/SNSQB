import { useEffect, useState, type CSSProperties } from "react";
import { FileText, ImageOff } from "lucide-react";
import { imageUrl } from "../../components/Avatar";
import type { Message } from "./api";

export function ChatMedia({ url, type, name, onOpen }: {
  url: string;
  type?: Message["message_type"];
  name?: string;
  onOpen: (url: string) => void;
}) {
  const [failed, setFailed] = useState(false);
  const [ratio, setRatio] = useState<number>();
  const src = imageUrl(url);
  if (!src || failed) return <span className="x-chat-media-error"><ImageOff size={18} /> Tệp không khả dụng</span>;
  if (type === "VIDEO") return <video className="x-chat-media-video" src={src} controls preload="metadata" onError={() => setFailed(true)} />;
  if (type !== "IMAGE" && type !== "GIF")
    return <a className="x-chat-file" href={src} target="_blank" rel="noreferrer"><FileText size={18} /><span>{name || "Tệp đính kèm"}</span></a>;
  return <button className="x-chat-media-image" type="button" data-loaded={!!ratio || undefined}
    style={ratio ? { "--chat-image-ratio": ratio } as CSSProperties : undefined} aria-label="Mở ảnh đính kèm" onClick={() => onOpen(src)}>
    <img src={src} alt="Ảnh đính kèm" referrerPolicy="no-referrer" onLoad={event => {
      const { naturalWidth, naturalHeight } = event.currentTarget;
      if (naturalWidth && naturalHeight) setRatio(naturalWidth / naturalHeight);
    }} onError={() => setFailed(true)} />
  </button>;
}

export function ChatAttachmentPreview({ file }: { file: File }) {
  const [preview, setPreview] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return file.type.startsWith("image/")
    ? <img src={preview || undefined} alt="Ảnh sẽ gửi" />
    : <span className="x-chat-file"><FileText size={18} /><span>{file.name}<small>{new Intl.NumberFormat("vi-VN").format(Math.ceil(file.size / 1024))} KB</small></span></span>;
}

export function messageCaption(message: Message) {
  const content = message.content;
  if (!content || !message.media_urls?.length) return content;
  // The existing sender uses the original basename as content for media without a caption.
  if ((message.message_type === "IMAGE" || message.message_type === "GIF" || message.message_type === "VIDEO") &&
      /^[^/\\\n]+\.(?:avif|gif|heic|jpe?g|png|webp|bmp|svg|mp4|mov|webm|m4v|mkv|avi)$/i.test(content)) return undefined;
  return content;
}
