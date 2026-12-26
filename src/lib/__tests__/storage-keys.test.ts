import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCloudinaryStorageKey,
  isLegacyLocalStorageKey,
  parseCloudinaryStorageKey,
} from "../../server/storage/keys";

test("Cloudinary storage keys round-trip resource type and public id", () => {
  const key = buildCloudinaryStorageKey(
    "image",
    "advers/user-1/abc-creative.png"
  );
  assert.equal(key, "image/advers/user-1/abc-creative.png");
  assert.deepEqual(parseCloudinaryStorageKey(key), {
    resourceType: "image",
    publicId: "advers/user-1/abc-creative.png",
  });
  assert.deepEqual(parseCloudinaryStorageKey("video/advers/user-1/spot"), {
    resourceType: "video",
    publicId: "advers/user-1/spot",
  });
  assert.deepEqual(parseCloudinaryStorageKey("raw/advers/user-1/brief.pdf"), {
    resourceType: "raw",
    publicId: "advers/user-1/brief.pdf",
  });
});

test("invalid and legacy storage keys are handled safely", () => {
  assert.equal(parseCloudinaryStorageKey("uploads/user-1/file.png"), null);
  assert.equal(parseCloudinaryStorageKey("unknown/public-id"), null);
  assert.equal(parseCloudinaryStorageKey("image/"), null);
  assert.equal(parseCloudinaryStorageKey("no-slash"), null);
  assert.equal(isLegacyLocalStorageKey("uploads/user-1/file.png"), true);
  assert.equal(isLegacyLocalStorageKey("image/advers/id"), false);
});
