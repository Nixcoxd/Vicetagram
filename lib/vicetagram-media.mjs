export const VICETAGRAM_MEDIA_LIMITS = Object.freeze({
  image: 20 * 1024 * 1024,
  video: 100 * 1024 * 1024,
});

const SUPPORTED_MEDIA_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "video/mp4",
  "video/webm",
]);

export function isSupportedVicetagramMedia(file) {
  return Boolean(file && SUPPORTED_MEDIA_TYPES.has(String(file.type || "").toLowerCase()));
}

export function getVicetagramMediaMaxBytes(file) {
  return String(file?.type || "").toLowerCase().startsWith("video/")
    ? VICETAGRAM_MEDIA_LIMITS.video
    : VICETAGRAM_MEDIA_LIMITS.image;
}

export function getVicetagramMediaBucket(file) {
  return String(file?.type || "").toLowerCase().startsWith("video/")
    ? "reels-private"
    : "captures-private";
}

export function isVicetagramVideoSource(source) {
  const value = String(source || "");
  return /\.(mp4|webm)(?:[?#]|$)/i.test(value);
}
