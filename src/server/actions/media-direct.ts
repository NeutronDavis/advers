"use server";

import { createHash, randomUUID } from "crypto";
import { v2 as cloudinary } from "cloudinary";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import {
  MAX_MEDIA_BYTES,
  mediaKindFromMime,
  sanitizeFileName,
  type MediaAssetDTO,
  type MediaKind,
} from "@/lib/media";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { buildCloudinaryStorageKey } from "@/server/storage/keys";

type CloudinaryResourceType = "image" | "video" | "raw";

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
}

export interface DirectUploadTicket {
  cloudName: string;
  apiKey: string;
  folder: string;
  publicId: string;
  timestamp: string;
  signature: string;
  resourceType: CloudinaryResourceType;
  uploadUrl: string;
  kind: MediaKind;
}

export type DirectUploadTicketResult =
  | { success: true; ticket: DirectUploadTicket }
  | { success: false; error: string };

export type DirectUploadRegisterResult =
  | { success: true; asset: MediaAssetDTO }
  | { success: false; error: string };

function getCloudinaryConfig(): CloudinaryConfig {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET."
    );
  }

  const folder =
    (process.env.CLOUDINARY_FOLDER ?? "advers")
      .trim()
      .replace(/^\/+|\/+$/g, "") || "advers";

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return { cloudName, apiKey, apiSecret, folder };
}

function resourceTypeForKind(kind: MediaKind): CloudinaryResourceType {
  if (kind === "IMAGE") return "image";
  if (kind === "VIDEO" || kind === "AUDIO") return "video";
  return "raw";
}

function signCloudinaryParams(
  params: Record<string, string>,
  apiSecret: string
): string {
  const stringToSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(`${stringToSign}${apiSecret}`).digest("hex");
}

function maxMediaBytes(): number {
  return Number(process.env.MAX_MEDIA_BYTES ?? MAX_MEDIA_BYTES);
}

/**
 * Returns short-lived signed parameters so the browser can upload the file
 * directly to Cloudinary, bypassing Next.js/proxy request body limits.
 */
export async function createDirectUploadTicketAction(input: {
  fileName: string;
  mime: string;
  size: number;
}): Promise<DirectUploadTicketResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Please sign in to upload media." };
  }

  const limited = await enforceRateLimit(
    `media-upload:${session.id}`,
    30,
    60_000
  );
  if (!limited.allowed) {
    return {
      success: false,
      error: `Too many uploads. Try again in ${Math.ceil(limited.retryAfterMs / 1000)}s.`,
    };
  }

  const fileName =
    typeof input?.fileName === "string" ? input.fileName.trim() : "";
  const mime =
    typeof input?.mime === "string" ? input.mime.trim().toLowerCase() : "";
  const size = Number(input?.size);

  if (!fileName) return { success: false, error: "Missing file name." };
  if (!Number.isFinite(size) || size <= 0) {
    return { success: false, error: "The file is empty." };
  }
  const limit = maxMediaBytes();
  if (size > limit) {
    return {
      success: false,
      error: `File is too large. Maximum is ${Math.round(limit / 1024 / 1024)} MB.`,
    };
  }

  const kind = mediaKindFromMime(mime);
  if (!kind) {
    return {
      success: false,
      error:
        "Unsupported file type. Use JPEG, PNG, WebP, MP4, WebM, MOV, MP3, WAV, OGG or PDF.",
    };
  }

  try {
    const { cloudName, apiKey, apiSecret, folder } = getCloudinaryConfig();
    const safeName = sanitizeFileName(fileName);
    const baseName = safeName.replace(/\.[^.]+$/, "") || "upload";
    const publicId = `${randomUUID()}-${baseName}`;
    const timestamp = String(Math.floor(Date.now() / 1000));
    const resourceType = resourceTypeForKind(kind);
    const signature = signCloudinaryParams(
      { folder, public_id: publicId, timestamp },
      apiSecret
    );

    return {
      success: true,
      ticket: {
        cloudName,
        apiKey,
        folder,
        publicId,
        timestamp,
        signature,
        resourceType,
        uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
        kind,
      },
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Cloudinary is not configured for uploads.",
    };
  }
}

/**
 * Verifies a direct Cloudinary upload through Cloudinary's Admin API and
 * creates the MediaAsset record. Only small JSON metadata reaches this action.
 */
export async function registerDirectMediaUploadAction(input: {
  publicId: string;
  resourceType: string;
  fileName: string;
  mime: string;
}): Promise<DirectUploadRegisterResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Please sign in to upload media." };
  }

  const limited = await enforceRateLimit(
    `media-register:${session.id}`,
    40,
    60_000
  );
  if (!limited.allowed) {
    return {
      success: false,
      error: `Too many uploads. Try again in ${Math.ceil(limited.retryAfterMs / 1000)}s.`,
    };
  }

  const publicId =
    typeof input?.publicId === "string" ? input.publicId.trim() : "";
  const resourceType = input?.resourceType;
  const mime =
    typeof input?.mime === "string" ? input.mime.trim().toLowerCase() : "";
  if (!publicId) return { success: false, error: "Missing uploaded file id." };
  if (
    resourceType !== "image" &&
    resourceType !== "video" &&
    resourceType !== "raw"
  ) {
    return { success: false, error: "Invalid uploaded resource type." };
  }
  const kind = mediaKindFromMime(mime);
  if (!kind) {
    return { success: false, error: "Unsupported uploaded file type." };
  }
  if (resourceTypeForKind(kind) !== resourceType) {
    return { success: false, error: "Uploaded file type does not match." };
  }

  try {
    const { folder } = getCloudinaryConfig();
    if (!publicId.startsWith(`${folder}/`)) {
      return { success: false, error: "Uploaded file is outside the media folder." };
    }

    const resource = (await cloudinary.api.resource(publicId, {
      resource_type: resourceType,
    })) as Record<string, unknown>;

    const bytes = Number(resource.bytes);
    const limit = maxMediaBytes();
    if (!Number.isFinite(bytes) || bytes <= 0) {
      return { success: false, error: "Cloudinary returned an invalid file size." };
    }
    if (bytes > limit) {
      return {
        success: false,
        error: `File is too large. Maximum is ${Math.round(limit / 1024 / 1024)} MB.`,
      };
    }

    const secureUrl =
      typeof resource.secure_url === "string" ? resource.secure_url : "";
    const storedPublicId =
      typeof resource.public_id === "string" ? resource.public_id : publicId;
    const storedResourceType =
      typeof resource.resource_type === "string"
        ? resource.resource_type
        : resourceType;
    if (!secureUrl || storedResourceType !== resourceType) {
      return {
        success: false,
        error: "Cloudinary upload could not be verified. Please try again.",
      };
    }

    const width =
      typeof resource.width === "number" ? Math.round(resource.width) : null;
    const height =
      typeof resource.height === "number" ? Math.round(resource.height) : null;
    const durationSec =
      kind !== "IMAGE" &&
      kind !== "DOCUMENT" &&
      typeof resource.duration === "number" &&
      Number.isFinite(resource.duration) &&
      resource.duration > 0
        ? Math.round(resource.duration)
        : null;

    const storageKey = buildCloudinaryStorageKey(
      storedResourceType,
      storedPublicId
    );
    const asset = await prisma.mediaAsset.create({
      data: {
        ownerId: session.id,
        kind,
        storageKey,
        url: secureUrl,
        mime,
        bytes: Math.round(bytes),
        width,
        height,
        durationSec,
        metadataSource: "SERVER",
        checksum: createHash("sha256")
          .update(`${storedPublicId}|${secureUrl}|${Math.round(bytes)}`)
          .digest("hex"),
        scanStatus: "PENDING",
        status: "VALIDATED",
      },
    });

    return {
      success: true,
      asset: {
        id: asset.id,
        url: asset.url,
        kind,
        mime: asset.mime,
        bytes: asset.bytes,
        width: asset.width,
        height: asset.height,
        durationSec: asset.durationSec,
      },
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not verify or save the uploaded file.",
    };
  }
}
