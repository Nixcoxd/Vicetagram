import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../app/page.js", import.meta.url), "utf8");
const loginBackground = await readFile(new URL("../public/login-bg.jpg", import.meta.url));
const expectedBackgroundSha1 = "98122c77838c810e134ccead2397978679cdb237";

assert.equal(
  createHash("sha1").update(Buffer.concat([Buffer.from(`blob ${loginBackground.length}\\0`), loginBackground])).digest("hex"),
  expectedBackgroundSha256,
  "El fondo original de inicio de sesión cambió. No continúes con el despliegue."
);
assert.match(page, /const LOGIN_BG_SRC = ["']\/login-bg\.jpg["']/);
assert.match(page, /src=\{LOGIN_BG_SRC\}/);
assert.match(page, /function GoldStarRow\([\s\S]*?const total = 6;/);
assert.match(page, /Nivel de advertencia: \$\{active\} de 6 estrellas/);
assert.match(page, /warningStars\}\/6/);
assert.match(page, /stars >= 6/);
assert.doesNotMatch(page, /warningStars\}\/5|max=\{5\}|count=\{5\}/);

console.log("OK: fondo original, ruta de acceso, seis niveles y umbral de bloqueo preservados.");
