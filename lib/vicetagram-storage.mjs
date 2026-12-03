const PRIVATE_MEDIA_BUCKETS = new Set(["captures-private", "reels-private"]);

export async function createVicetagramSignedMediaUrl({
  supabaseUrl,
  publishableKey,
  accessToken,
  bucket,
  objectPath,
  fetchImpl = fetch,
}) {
  if (!supabaseUrl || !publishableKey || !accessToken) {
    throw new Error("Faltan credenciales para leer multimedia privada.");
  }
  if (!PRIVATE_MEDIA_BUCKETS.has(bucket) || !objectPath || objectPath.split("/").some((part) => !part || part === "." || part === "..")) {
    throw new Error("La ruta de multimedia privada no es válida.");
  }

  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const response = await fetchImpl(`${supabaseUrl}/storage/v1/object/sign/${bucket}/${encodedPath}`, {
    method: "POST",
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ expiresIn: 3600 }),
  });
  if (!response.ok) throw new Error(`No se pudo leer la multimedia privada (HTTP ${response.status})`);
  const data = await response.json();
  const signed = data.signedURL || data.signedUrl;
  if (!signed) throw new Error("Supabase no devolvió una URL firmada.");
  return signed.startsWith("http") ? signed : `${supabaseUrl}${signed}`;
}
