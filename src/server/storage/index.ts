import { randomUUID } from "crypto";
import { unlink } from "fs/promises";
import path from "path";
import { v2 as cloudinary } from "cloudinary";
import { sanitizeFileName } from "@/lib/media";
import {
  buildCloudinaryStorageKey,
  isLegacyLocalStorageKey,
  parseCloudinaryStorageKey,
} from "./keys";

export interface StoredFile {
  storageKey: string;
  url: string;
}

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
}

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

function uploadBufferToCloudinary(
  buffer: Buffer,
  options: {
    folder: string;
    publicId: string;
  }
): Promise<{ publicId: string; resourceType: string; secureUrl: string }> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder,
        public_id: options.publicId,
        resource_type: "auto",
        overwrite: false,
      },
      (error, result) => {
        if (error) {
          reject(
            new Error(error.message || "Cloudinary upload failed.")
          );
          return;
        }
        if (!result?.public_id || !result.resource_type || !result.secure_url) {
          reject(new Error("Cloudinary upload returned an incomplete response."));
          return;
        }
        resolve({
          publicId: result.public_id,
          resourceType: result.resource_type,
          secureUrl: result.secure_url,
        });
      }
    );
    stream.end(buffer);
  });
}

/**
 * Uploads media to Cloudinary and returns its secure URL plus a storage key
 * (`<resource_type>/<public_id>`) suitable for later deletion.
 */
export async function saveUploadedFile(input: {
  buffer: Buffer;
  originalName: string;
  userId: string;
}): Promise<StoredFile> {
  const { folder } = getCloudinaryConfig();
  const safeName = sanitizeFileName(input.originalName);
  const baseName = safeName.replace(/\.[^.]+$/, "") || "upload";
  const publicId = `${randomUUID()}-${baseName}`;

  const uploaded = await uploadBufferToCloudinary(input.buffer, {
    folder,
    publicId,
  });

  return {
    storageKey: buildCloudinaryStorageKey(
      uploaded.resourceType,
      uploaded.publicId
    ),
    url: uploaded.secureUrl,
  };
}

export interface DeleteStoredFileResult {
  success: boolean;
  error?: string;
}

/**
 * Strict delete used by admin storage management. Returns success only after
 * the Cloudinary asset is destroyed (or already absent). Legacy local keys
 * (`uploads/...`) remove the file under `public/`.
 */
export async function deleteStoredFile(
  storageKey: string
): Promise<DeleteStoredFileResult> {
  if (isLegacyLocalStorageKey(storageKey)) {
    const absolutePath = path.join(process.cwd(), "public", storageKey);
    try {
      await unlink(absolutePath);
      return { success: true };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return { success: true };
      }
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "Could not delete the local file.",
      };
    }
  }

  const parsed = parseCloudinaryStorageKey(storageKey);
  if (!parsed) {
    return {
      success: false,
      error: "This asset does not have a valid Cloudinary storage key.",
    };
  }

  try {
    getCloudinaryConfig();
    const result = await cloudinary.uploader.destroy(parsed.publicId, {
      resource_type: parsed.resourceType,
      invalidate: true,
    });
    if (result.result === "ok" || result.result === "not found") {
      return { success: true };
    }
    return {
      success: false,
      error: `Cloudinary returned "${result.result ?? "unknown"}".`,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not delete the Cloudinary asset.",
    };
  }
}

/**
 * Deletes a Cloudinary asset by storage key (best-effort cleanup for upload
 * failure paths). Legacy local keys (`uploads/...`) remove the file under `public/`.
 */
export async function deleteUploadedFile(storageKey: string): Promise<void> {
  const result = await deleteStoredFile(storageKey);
  if (!result.success) {
    console.warn("Could not delete Cloudinary asset:", result.error);
  }
}
