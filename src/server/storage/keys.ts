export const CLOUDINARY_RESOURCE_TYPES = ["image", "video", "raw"] as const;

export type CloudinaryResourceType = (typeof CLOUDINARY_RESOURCE_TYPES)[number];

export function buildCloudinaryStorageKey(
  resourceType: string,
  publicId: string
): string {
  return `${resourceType}/${publicId}`;
}

export function parseCloudinaryStorageKey(
  storageKey: string
): { resourceType: CloudinaryResourceType; publicId: string } | null {
  const slashIndex = storageKey.indexOf("/");
  if (slashIndex <= 0 || slashIndex === storageKey.length - 1) return null;
  const resourceType = storageKey.slice(0, slashIndex);
  if (
    !CLOUDINARY_RESOURCE_TYPES.includes(
      resourceType as CloudinaryResourceType
    )
  ) {
    return null;
  }
  const publicId = storageKey.slice(slashIndex + 1);
  if (!publicId) return null;
  return {
    resourceType: resourceType as CloudinaryResourceType,
    publicId,
  };
}

export function isLegacyLocalStorageKey(storageKey: string): boolean {
  return storageKey.startsWith("uploads/");
}
