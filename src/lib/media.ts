export type MediaKind = "IMAGE" | "VIDEO" | "AUDIO" | "DOCUMENT";

export interface MediaAssetDTO {
  id: string;
  url: string;
  kind: MediaKind;
  mime: string;
  bytes: number;
  width: number | null;
  height: number | null;
  durationSec: number | null;
}

export const MAX_MEDIA_BYTES = 200 * 1024 * 1024;

const MIME_KIND: Record<string, MediaKind> = {
  "image/jpeg": "IMAGE",
  "image/png": "IMAGE",
  "image/webp": "IMAGE",
  "image/gif": "IMAGE",
  "video/mp4": "VIDEO",
  "video/webm": "VIDEO",
  "video/quicktime": "VIDEO",
  "audio/mpeg": "AUDIO",
  "audio/mp4": "AUDIO",
  "audio/wav": "AUDIO",
  "audio/x-wav": "AUDIO",
  "audio/ogg": "AUDIO",
  "application/pdf": "DOCUMENT",
};

export function mediaKindFromMime(mime: string): MediaKind | null {
  return MIME_KIND[mime.toLowerCase()] ?? null;
}

export function isAllowedMediaMime(mime: string): boolean {
  return mediaKindFromMime(mime) !== null;
}

export function isMp3Upload(fileName: string, mimeType: string): boolean {
  const name = fileName.trim().toLowerCase();
  const mime = mimeType.trim().toLowerCase();
  return (
    name.endsWith(".mp3") && (mime === "audio/mpeg" || mime === "audio/mp3")
  );
}

export function hasMp3Signature(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 2) return false;
  // ID3v2 tag header.
  if (
    buffer.length >= 3 &&
    buffer[0] === 0x49 &&
    buffer[1] === 0x44 &&
    buffer[2] === 0x33
  ) {
    return true;
  }
  // MPEG audio frame sync: 11 set bits (0xFF followed by 111xxxxx).
  return buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0;
}

export function sanitizeFileName(name: string): string {
  const base = name
    .split(/[\\/]/)
    .pop()
    ?.replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return base || "upload";
}
