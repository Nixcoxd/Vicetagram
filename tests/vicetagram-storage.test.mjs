import test from "node:test";
import assert from "node:assert/strict";
import {
  createVicetagramSignedMediaUrl,
} from "../lib/vicetagram-storage.mjs";

test("requests a time-limited private URL with the authenticated user token", async () => {
  let captured;
  const signed = await createVicetagramSignedMediaUrl({
    supabaseUrl: "https://example.supabase.co",
    publishableKey: "sb_publishable_test",
    accessToken: "user-session-jwt",
    bucket: "reels-private",
    objectPath: "player one/reels/clip 01.mp4",
    fetchImpl: async (url, options) => {
      captured = { url, options };
      return { ok: true, json: async () => ({ signedURL: "/storage/v1/object/sign/reels-private/token" }) };
    },
  });
  assert.equal(captured.url, "https://example.supabase.co/storage/v1/object/sign/reels-private/player%20one/reels/clip%2001.mp4");
  assert.equal(captured.options.method, "POST");
  assert.equal(captured.options.headers.apikey, "sb_publishable_test");
  assert.equal(captured.options.headers.Authorization, "Bearer user-session-jwt");
  assert.deepEqual(JSON.parse(captured.options.body), { expiresIn: 3600 });
  assert.equal(signed, "https://example.supabase.co/storage/v1/object/sign/reels-private/token");
});

test("rejects missing credentials and paths outside private media buckets", async () => {
  const base = { supabaseUrl: "https://example.supabase.co", publishableKey: "key", accessToken: "jwt", objectPath: "owner/file.mp4" };
  await assert.rejects(createVicetagramSignedMediaUrl({ ...base, bucket: "captures" }), /ruta de multimedia privada/);
  await assert.rejects(createVicetagramSignedMediaUrl({ ...base, bucket: "captures-private", objectPath: "../secret" }), /ruta de multimedia privada/);
  await assert.rejects(createVicetagramSignedMediaUrl({ ...base, bucket: "reels-private", accessToken: "" }), /Faltan credenciales/);
});

test("surfaces denied private reads instead of exposing a public fallback", async () => {
  await assert.rejects(createVicetagramSignedMediaUrl({
    supabaseUrl: "https://example.supabase.co",
    publishableKey: "key",
    accessToken: "jwt",
    bucket: "captures-private",
    objectPath: "owner/photo.webp",
    fetchImpl: async () => ({ ok: false, status: 403 }),
  }), /HTTP 403/);
});
