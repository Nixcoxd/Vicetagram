import test from "node:test";
import assert from "node:assert/strict";
import {
  VICETAGRAM_MEDIA_LIMITS,
  isSupportedVicetagramMedia,
  getVicetagramMediaMaxBytes,
  getVicetagramMediaBucket,
  isVicetagramVideoSource,
} from "../lib/vicetagram-media.mjs";

test("accepts only the image and video MIME types configured in private buckets", () => {
  for (const type of ["image/png", "image/jpeg", "image/webp", "video/mp4", "video/webm"]) {
    assert.equal(isSupportedVicetagramMedia({ type }), true, type);
  }
  for (const type of ["image/gif", "image/svg+xml", "video/quicktime", "application/pdf", ""]) {
    assert.equal(isSupportedVicetagramMedia({ type }), false, type);
  }
  assert.equal(isSupportedVicetagramMedia(null), false);
});

test("enforces storage-aligned file size limits", () => {
  assert.equal(VICETAGRAM_MEDIA_LIMITS.image, 20 * 1024 * 1024);
  assert.equal(VICETAGRAM_MEDIA_LIMITS.video, 100 * 1024 * 1024);
  assert.equal(getVicetagramMediaMaxBytes({ type: "image/jpeg" }), 20 * 1024 * 1024);
  assert.equal(getVicetagramMediaMaxBytes({ type: "video/mp4" }), 100 * 1024 * 1024);
});

test("routes images and videos to their private storage buckets", () => {
  assert.equal(getVicetagramMediaBucket({ type: "image/webp" }), "captures-private");
  assert.equal(getVicetagramMediaBucket({ type: "video/webm" }), "reels-private");
});

test("detects supported video paths including signed URL query strings", () => {
  assert.equal(isVicetagramVideoSource("reels-private/player/clip.mp4"), true);
  assert.equal(isVicetagramVideoSource("https://cdn.example/clip.webm?token=abc"), true);
  assert.equal(isVicetagramVideoSource("captures-private/player/photo.webp"), false);
  assert.equal(isVicetagramVideoSource("https://cdn.example/clip.mov"), false);
  assert.equal(isVicetagramVideoSource(""), false);
});
