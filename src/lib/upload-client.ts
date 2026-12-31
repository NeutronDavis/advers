"use client";

import type { MediaAssetDTO } from "@/lib/media";
import {
  createDirectUploadTicketAction,
  registerDirectMediaUploadAction,
} from "@/server/actions/media-direct";

export type DirectUploadResult =
  | { success: true; asset: MediaAssetDTO }
  | { success: false; error: string };

/**
 * Uploads a browser File directly to Cloudinary using a short-lived signature
 * from our server, then registers the resulting MediaAsset. This avoids sending
 * the file bytes through Next.js or a reverse proxy body limit.
 */
export async function uploadMediaFileDirect(
  file: File
): Promise<DirectUploadResult> {
  if (!file || file.size <= 0) {
    return { success: false, error: "Choose a file to upload." };
  }

  const ticketResult = await createDirectUploadTicketAction({
    fileName: file.name,
    mime: file.type,
    size: file.size,
  });
  if (!ticketResult.success) {
    return { success: false, error: ticketResult.error };
  }
  const ticket = ticketResult.ticket;

  const uploadData = new FormData();
  uploadData.append("file", file);
  uploadData.append("api_key", ticket.apiKey);
  uploadData.append("timestamp", ticket.timestamp);
  uploadData.append("signature", ticket.signature);
  uploadData.append("folder", ticket.folder);
  uploadData.append("public_id", ticket.publicId);

  let response: Response;
  try {
    response = await fetch(ticket.uploadUrl, {
      method: "POST",
      body: uploadData,
    });
  } catch {
    return {
      success: false,
      error: "Could not reach the media storage service. Check your connection and try again.",
    };
  }

  const payload = (await response.json().catch(() => null)) as
    | {
        public_id?: string;
        resource_type?: string;
        error?: { message?: string };
      }
    | null;

  if (!response.ok || !payload?.public_id || !payload?.resource_type) {
    return {
      success: false,
      error:
        payload?.error?.message ||
        "The file upload to Cloudinary did not complete. Please try again.",
    };
  }

  const registered = await registerDirectMediaUploadAction({
    publicId: payload.public_id,
    resourceType: payload.resource_type,
    fileName: file.name,
    mime: file.type,
  });
  if (!registered.success) {
    return { success: false, error: registered.error };
  }

  return { success: true, asset: registered.asset };
}
