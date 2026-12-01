import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../components/VicetagramClient.jsx", import.meta.url), "utf8");
const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const authClient = await readFile(new URL("../lib/supabase/client.js", import.meta.url), "utf8");
const authServer = await readFile(new URL("../lib/supabase/server.js", import.meta.url), "utf8");
const authProxy = await readFile(new URL("../proxy.ts", import.meta.url), "utf8");
const authCallback = await readFile(new URL("../app/auth/callback/route.js", import.meta.url), "utf8");
const loginPage = await readFile(new URL("../app/login/page.js", import.meta.url), "utf8");
const resetPage = await readFile(new URL("../app/reset-password/page.js", import.meta.url), "utf8");
const globalCss = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");


const loginBackground = await readFile(new URL("../public/login-bg.jpg", import.meta.url));
const signupCallsMigration = await readFile(
  new URL("../supabase/migrations/202611300001_vicetagram_signup_and_call_signals_security.sql", import.meta.url),
  "utf8"
);
const coreRlsMigration = await readFile(
  new URL("../supabase/migrations/202611300002_vicetagram_core_rls_storage.sql", import.meta.url),
  "utf8"
);
const socialInteractionsMigration = await readFile(
  new URL("../supabase/migrations/202611300003_social_interactions.sql", import.meta.url),
  "utf8"
);
const notificationsMigration = await readFile(
  new URL("../supabase/migrations/202611300004_notifications.sql", import.meta.url),
  "utf8"
);
const reelsMigration = await readFile(
  new URL("../supabase/migrations/202611300005_video_reels.sql", import.meta.url),
  "utf8"
);
const privateMediaMigration = await readFile(
  new URL("../supabase/migrations/202611300006_private_media_storage.sql", import.meta.url),
  "utf8"
);
const carouselMigration = await readFile(
  new URL("../supabase/migrations/202611300007_post_carousels.sql", import.meta.url),
  "utf8"
);
const storyViewsMigration = await readFile(
  new URL("../supabase/migrations/202611300008_story_views.sql", import.meta.url),
  "utf8"
);
const blocksReportsMigration = await readFile(
  new URL("../supabase/migrations/202611300009_blocks_and_reports.sql", import.meta.url),
  "utf8"
);
const closeFriendsMigration = await readFile(
  new URL("../supabase/migrations/202611300010_close_friends.sql", import.meta.url),
  "utf8"
);
const turnRoute = await readFile(
  new URL("../app/api/turn-credentials/route.js", import.meta.url),
  "utf8"
);
const postViewsMigration = await readFile(
  new URL("../supabase/migrations/202611300011_post_views.sql", import.meta.url),
  "utf8"
);












const expectedBackgroundSha1 = "98122c77838c810e134ccead2397978679cdb237";

assert.equal(
  createHash("sha1").update(Buffer.concat([Buffer.from(`blob ${loginBackground.length}\0`), loginBackground])).digest("hex"),
  expectedBackgroundSha1,
  "El fondo original de inicio de sesión cambió. No continúes con el despliegue."
);
assert.match(page, /const LOGIN_BG_SRC = ["']\/login-bg\.jpg["']/);
assert.match(page, /src=\{LOGIN_BG_SRC\}/);
assert.match(page, /function GoldStarRow\([\s\S]*?const total = 5;/);
assert.match(page, /Nivel de advertencia: \$\{active\} de 5 estrellas/);
assert.match(page, /warningStars\}\/5/);
assert.doesNotMatch(page, /stars >= 6|warningStars\}\/6|count=\{6\}/);
assert.match(page, /admin_set_profile_moderation_v2/);
assert.match(page, /isModerationRestricted/);
assert.match(page, /moderation_appeals/);
assert.match(page, /submitModerationAppeal/);
assert.match(page, /toggleLikeComment/);
assert.match(page, /comment_likes/);
assert.match(page, /Durante la restricción solo puedes dar Me gusta a los comentarios/);

assert.ok(page.includes('import { createClient } from "@supabase/supabase-js";'));
assert.ok(page.includes('.channel(channelName)'));
assert.ok(page.includes('filter: `sender_id=eq.${activeHandle}`'));
assert.ok(page.includes('filter: `recipient_id=eq.${activeHandle}`'));
assert.ok(page.includes('void realtimeClient.removeChannel(channel)'));
assert.ok(page.includes('const dmFallbackTimer = setInterval'));
assert.ok(page.includes('}, 10000);'));
assert.ok(page.includes('table: "direct_message_presence"'));
assert.ok(page.includes('const presenceTimer = setInterval(() => refreshPeerTyping(activeChatHandle), 10000);'));


await assert.rejects(readFile(new URL("../app/api/auth-2fa/route.js", import.meta.url)));
await assert.rejects(readFile(new URL("../app/api/verify-capture/route.js", import.meta.url)));
assert.ok(page.includes('pc.onconnectionstatechange'));
assert.ok(page.includes('pc.connectionState === "connected"'));
assert.ok(page.includes('status: "connecting"'));
assert.ok(page.includes('role: "caller"'));
assert.ok(page.includes('role: "callee"'));
assert.doesNotMatch(page, /mediaMode: "simulated"/);
assert.doesNotMatch(page, /setTimeout\(\(\) =>[\s\S]{0,220}status: "connected"/);



assert.ok(!page.includes("profiles?email=ilike"));
assert.ok(signupCallsMigration.includes("create trigger on_auth_user_created_vicetagram_profile"));
assert.ok(signupCallsMigration.includes("drop policy if exists allow_all_call_signals_dev"));
assert.ok(signupCallsMigration.includes("guard_call_signal_update"));
assert.ok(signupCallsMigration.includes("auth_user_id"));
assert.ok(!signupCallsMigration.includes("username"));
assert.ok(!signupCallsMigration.includes("id, user_id, username"));
assert.ok(!signupCallsMigration.includes("caller_candidates"));
assert.ok(!signupCallsMigration.includes("callee_candidates"));

assert.equal(packageJson.dependencies["@supabase/ssr"], "0.12.7");
assert.ok(authClient.includes("createBrowserClient"));
assert.ok(authClient.includes("getSupabaseBrowserClient"));
assert.ok(authServer.includes("createServerClient"));
assert.ok(authServer.includes("await cookies()"));
assert.ok(authProxy.includes("export async function proxy"));
assert.ok(authProxy.includes("supabase.auth.getUser()"));
assert.ok(authProxy.includes('const isApiRoute = pathname.startsWith("/api/")'), "Las rutas API deben conservar respuestas HTTP/JSON propias en lugar de redirigir al login.");
assert.ok(authProxy.includes("&& !isApiRoute"), "El proxy no debe convertir solicitudes API no autenticadas en redirecciones HTML.");
assert.ok(turnRoute.includes('authorization.startsWith("Bearer ")'), "El endpoint de credenciales TURN debe exigir un token Bearer.");
assert.ok(turnRoute.includes('status: 401'), "El endpoint de credenciales TURN debe responder 401 cuando falta o no es válido el token.");
assert.ok(authCallback.includes("exchangeCodeForSession"));
assert.ok(resetPage.includes("auth.updateUser({ password })"));
assert.ok(page.includes("/auth/callback?next=/reset-password"));
assert.ok(page.includes("getSupabaseBrowserClient"));
assert.ok(page.includes("auth.signInWithPassword"));
assert.ok(page.includes("auth.signUp"));
assert.ok(page.includes("auth.onAuthStateChange"));
assert.ok(page.includes("auth.signOut"));
assert.ok(page.includes("restoreSession"));
assert.ok(!page.includes('sbFetch("/auth/v1/token?grant_type=password"'));
assert.ok(!page.includes('sbFetch("/auth/v1/signup"'));
assert.equal(packageJson.dependencies.next, "16.4.6");
assert.equal(packageJson.dependencies.react, "19.3.1");
assert.equal(packageJson.dependencies["react-dom"], "19.3.1");
assert.ok(page.includes("Solicitudes de seguimiento"));
assert.ok(page.includes("respondToFriendRequest"));
assert.ok(page.includes("/rest/v1/rpc/admin_set_profile_moderation"));
assert.ok(page.includes("${activeHandle}/avatars/"));
assert.ok(page.includes("${activeHandle}/stories/"));
assert.ok(page.includes('const folder = isVideo ? "reels" : "posts"'));
assert.ok(page.includes('activeHandle + "/" + folder + "/"'));
assert.ok(!page.includes("/rest/v1/profiles?select=*"));
assert.ok(!page.includes("profiles?email=ilike"));
assert.ok(coreRlsMigration.includes("drop policy if exists allow_all_profiles"));
assert.ok(coreRlsMigration.includes("drop policy if exists allow_all_posts"));
assert.ok(coreRlsMigration.includes("drop policy if exists allow_all_comments"));
assert.ok(coreRlsMigration.includes("drop policy if exists allow_all_stories"));
assert.ok(coreRlsMigration.includes("drop policy if exists allow_all_friend_requests"));
assert.ok(coreRlsMigration.includes("captures_authenticated_insert"));
assert.ok(coreRlsMigration.includes("admin_set_profile_moderation"));
assert.ok(coreRlsMigration.includes("dm_sender_insert"));
assert.ok(coreRlsMigration.includes("dm_presence_insert_sender"));
assert.ok(coreRlsMigration.includes("dm_participants_select"));
assert.ok(coreRlsMigration.includes("dm_participant_update"));
assert.ok(coreRlsMigration.includes("dm_sender_delete"));
assert.ok(coreRlsMigration.includes("dm_media_read_participant"));
assert.ok(coreRlsMigration.includes("guard_direct_message_update"));
assert.ok(coreRlsMigration.includes("protect_owner_badge"));
assert.ok(socialInteractionsMigration.includes("create table if not exists public.post_likes"));
assert.ok(socialInteractionsMigration.includes("create table if not exists public.saved_posts"));
assert.ok(socialInteractionsMigration.includes("post_likes_select_visible"));
assert.ok(socialInteractionsMigration.includes("saved_posts_select_self"));
assert.ok(socialInteractionsMigration.includes("alter publication supabase_realtime add table public.post_likes"));
assert.ok(page.includes("syncPostLikes"));
assert.ok(page.includes("syncSavedPosts"));
assert.ok(page.includes("/rest/v1/post_likes"));
assert.ok(page.includes("/rest/v1/saved_posts"));
assert.ok(page.includes("resolution=ignore-duplicates"));
assert.ok(notificationsMigration.includes("create table if not exists public.notifications"));
assert.ok(notificationsMigration.includes("notify_vicetagram_direct_message"));
assert.ok(notificationsMigration.includes("notify_vicetagram_post_like"));
assert.ok(notificationsMigration.includes("notify_vicetagram_friend_request"));
assert.ok(notificationsMigration.includes("alter publication supabase_realtime add table public.notifications"));
assert.ok(page.includes("syncNotifications"));
assert.ok(page.includes("markAllNotificationsRead"));
assert.ok(page.includes("markNotificationRead"));
assert.ok(page.includes("notificationFilter"));
assert.ok(page.includes("aria-label=\"Filtrar notificaciones\""));
assert.ok(page.includes("No leídas ({unreadNotifCount})"));
assert.ok(page.includes("void markNotificationRead(n.id)"));
assert.ok(page.includes("vt-notification-item"));
assert.ok(page.includes("notifications.filter((n) => notificationFilter === \"all\" || !n.read)"));
const notificationOpenHandlers = [...page.matchAll(/onClick=\{\(\) => \{\s*setNotificationsOpen\(true\);\s*\}\}/g)];
assert.equal(notificationOpenHandlers.length, 2, "Los dos accesos al centro de notificaciones deben estar presentes.");
assert.ok(
  notificationOpenHandlers.every((match) => !match[0].includes("markAllNotificationsRead")),
  "Abrir el centro de notificaciones nunca debe marcar automáticamente todas como leídas."
);
assert.match(
  page,
  /onClick=\{\(\) => \{\s*void markAllNotificationsRead\(\);\s*\}\}/,
  "La acción manual «Marcar leídas» debe seguir disponible."
);
assert.ok(page.includes("void markNotificationRead(n.id)"), "Abrir una notificación individual debe marcar solo esa notificación como leída.");
assert.ok(reelsMigration.includes("add column if not exists media_type"));
assert.ok(reelsMigration.includes("create policy reels_authenticated_insert"));
assert.ok(page.includes("video/mp4,video/webm"));
assert.ok(page.includes('media_type: isVideo ? "video" : "image"'));
assert.ok(page.includes("reelPosts.map"));
assert.ok(page.includes("<video"));
assert.ok(privateMediaMigration.includes("captures-private"));
assert.ok(privateMediaMigration.includes("reels-private"));
assert.ok(privateMediaMigration.includes("can_view_vicetagram_profile"));
assert.ok(page.includes("signStorageReference"));
assert.ok(page.includes("storageObjectFromValue"));
assert.ok(page.includes("/storage/v1/object/captures-private/"));
assert.ok(carouselMigration.includes("create table if not exists public.post_media"));
assert.ok(carouselMigration.includes("post_media_select_visible"));
assert.ok(page.includes("multiple accept="));
assert.ok(page.includes("/rest/v1/post_media"));
assert.ok(page.includes("movePostCarousel"));
assert.ok(page.includes('className="vt-story-rail"'), "El feed debe conservar la fila horizontal de historias.");
assert.ok(page.includes('aria-label={myActiveStories.length > 0 ? "Ver tu historia" : "Crear tu historia"}'), "El acceso a la historia propia debe tener una etiqueta accesible contextual.");
assert.ok(page.includes('aria-label={`Ver historia de ${st.display_name || st.player_id}`}'), "Cada historia debe anunciar el nombre de su autor.");
assert.ok(page.includes('aria-label={`Ver perfil de ${u.display_name || u.player_id}`}'), "Los perfiles sugeridos deben tener etiquetas accesibles.");
assert.ok(globalCss.includes(".vt-story-rail > button:focus-visible"), "Los accesos a historias deben mostrar foco visible por teclado.");
assert.ok(globalCss.includes("touch-action: manipulation;"), "Los accesos táctiles a historias deben responder sin demoras de doble toque.");
assert.ok(globalCss.includes(".vt-story-rail > button {\n  min-height: 44px;"), "Los accesos a historias deben conservar un objetivo táctil mínimo.");
assert.ok(page.includes('className="vt-post-carousel-control"'), "Los controles del carrusel deben conservar su clase accesible.");
assert.ok(page.includes('aria-live="polite"'), "El indicador del carrusel debe anunciar cambios de imagen a lectores de pantalla.");
assert.ok(globalCss.includes(".vt-post-carousel-control"), "Los controles del carrusel deben conservar estilos dedicados.");
assert.ok(globalCss.includes("min-width: 44px;"), "Los controles del carrusel deben conservar un objetivo táctil mínimo.");
assert.ok(globalCss.includes(".vt-post-carousel-control:focus-visible"), "Los controles del carrusel deben mostrar foco visible.");
assert.ok(page.includes("getPostMediaItems"));
assert.ok(storyViewsMigration.includes("create table if not exists public.story_views"));
assert.ok(storyViewsMigration.includes("story_views_select_owner_or_viewer"));
assert.ok(storyViewsMigration.includes("story_views_insert_self"));
assert.ok(page.includes("openStory(story)"));
assert.ok(page.includes("/rest/v1/story_views"));
assert.ok(page.includes("visualizaciones"));
assert.ok(blocksReportsMigration.includes("create table if not exists public.user_blocks"));
assert.ok(blocksReportsMigration.includes("create table if not exists public.user_reports"));
assert.ok(blocksReportsMigration.includes("private.is_vicetagram_blocked"));
assert.ok(blocksReportsMigration.includes("admin_list_user_reports"));
assert.ok(page.includes("syncBlockedUsers"));
assert.ok(page.includes("toggleBlockUser"));
assert.ok(page.includes("submitUserReport"));
assert.ok(page.includes("reportModalOpen"));
assert.ok(closeFriendsMigration.includes("create table if not exists public.close_friends"));
assert.ok(closeFriendsMigration.includes("close_friends_only"));
assert.ok(closeFriendsMigration.includes("private.is_vicetagram_close_friend"));
assert.ok(page.includes("syncCloseFriends"));
assert.ok(page.includes("toggleCloseFriend"));
assert.ok(page.includes("close_friends_only: Boolean(storyCloseFriendsOnly)"));
assert.ok(closeFriendsMigration.includes("add column if not exists story_text text"));
assert.ok(page.includes("story_text: storyTextDraft.trim()"));
assert.ok(page.includes('const storyBucket = storyIsVideo ? "reels-private" : "captures-private"'));
assert.ok(page.includes('media_type: storyIsVideo ? "video" : "image"'));
assert.ok(page.includes('storyViewer.media_type === "video" && storyViewer.video_url'));
assert.ok(page.includes('accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"'));
assert.ok(page.includes('video_url: storyIsVideo ? uploadedStoryRef : null'));
assert.ok(page.includes('const row = Array.isArray(inserted) ? inserted[0] : inserted'));
assert.ok(page.includes('if (!row?.id) throw new Error("Supabase no devolvió el ID de la historia.")'));
assert.ok(page.includes('await sbFetch("/storage/v1/object/" + objectRef.bucket + "/" + encodedPath, { method: "DELETE" })'));


assert.ok(page.includes("Reaccionó a tu historia"));

assert.ok(turnRoute.includes("createHmac"));
assert.ok(turnRoute.includes("auth.getUser"));
assert.ok(turnRoute.includes("TURN_SHARED_SECRET"));
assert.ok(page.includes("async function getIceServers"));
assert.ok(page.includes("iceServers: await getIceServers()"));
assert.ok(postViewsMigration.includes("create table if not exists public.post_views"));
assert.ok(postViewsMigration.includes("post_views_insert_self"));
assert.ok(page.includes("recordPostView"));
assert.ok(page.includes("/rest/v1/post_views"));
assert.ok(page.includes("onPlay={() => { void recordPostView"));






assert.ok(page.includes('const bucket = isVideo ? "reels-private" : "captures-private"'));









assert.ok(page.includes("const [inboxSearch, setInboxSearch] = useState(\"\");"));
assert.ok(page.includes("Buscar conversaciones o jugadores..."));
assert.ok(page.includes("unreadMessageCount"));
assert.ok(page.includes("📷 Foto"));
assert.ok(page.includes("🎙 Nota de voz"));
assert.ok(page.includes('(file.type || "").split(";")[0].trim().toLowerCase()'), "Las notas de voz deben aceptar MIME con parámetros de códec.");
assert.ok(page.includes("!allowed.includes(normalizedMimeType)"), "La validación de audio debe usar el MIME normalizado.");
assert.ok(page.includes('"audio/webm;codecs=opus"'), "La grabación Opus debe mantenerse soportada.");
assert.ok(page.includes("className=\"vt-dm-thread\""));
assert.ok(page.includes("className=\"vt-dm-composer\""));
assert.ok(globalCss.includes('.vt-dm-composer:has(button[title="Cancelar grabación"])'), "El compositor de voz debe adaptarse cuando se muestra cancelar.");
assert.ok(globalCss.includes("grid-template-columns: 34px 34px 34px minmax(0, 1fr) auto !important;"), "El compositor debe caber en móviles compactos durante la grabación.");
assert.ok(page.includes('className="vt-story-rail"'));
assert.ok(globalCss.includes("scroll-snap-type: x proximity;"), "La fila de historias debe conservar el desplazamiento horizontal con ajuste suave.");
assert.ok(globalCss.includes(".vt-story-rail::-webkit-scrollbar { display: none; }"), "La fila de historias debe ocultar la barra sin eliminar el desplazamiento táctil.");
assert.ok(page.includes('className="vt-reel-open"'));
assert.ok(globalCss.includes(".vt-reel-open {\n  min-width: 44px;\n  min-height: 44px;"), "Los controles para abrir Reels deben tener un área táctil accesible.");
assert.ok(globalCss.includes(".vt-reel-open:focus-visible"), "Los controles de Reels deben mostrar foco visible al navegar con teclado.");
assert.ok(page.includes('className="vt-notification-filters"'), "El centro de notificaciones debe conservar sus filtros.");
assert.ok(page.includes('aria-pressed={notificationFilter === "all"}'), "El filtro Todas debe exponer su estado accesible.");
assert.ok(page.includes('aria-pressed={notificationFilter === "unread"}'), "El filtro No leídas debe exponer su estado accesible.");
assert.ok(globalCss.includes(".vt-notification-item:focus-visible"), "Las notificaciones deben tener foco visible por teclado.");
assert.ok(globalCss.includes("min-height: 80px !important;"), "Las notificaciones deben conservar un área cómoda para tocar en móvil.");
assert.ok(page.includes('className="vt-notifications-panel"'), "El centro de notificaciones debe conservar su panel accesible.");
assert.ok(page.includes('aria-modal="true"'), "El panel de notificaciones debe anunciarse como diálogo modal.");
assert.ok(globalCss.includes(".vt-notifications-panel"), "El panel debe conservar estilos dedicados para móvil.");
assert.ok(globalCss.includes("env(safe-area-inset-bottom, 0px)"), "El panel debe respetar el área segura inferior del dispositivo.");
assert.ok(globalCss.includes("overscroll-behavior: contain;"), "El desplazamiento del panel debe mantenerse contenido.");

assert.ok(page.includes("profileConnectionsOpen"));
assert.ok(page.includes("profileConnectionsTab"));
assert.ok(page.includes("vt-profile-connections"));
assert.ok(page.includes("myFollowersList.length"));
assert.ok(page.includes("myFollowingList.length"));
assert.ok(page.includes("aria-pressed={profileGridTab === t.id}"));
assert.ok(page.includes("handleSaveProfileChanges"));

assert.ok(page.includes("handlePublishCapture"));
assert.ok(page.includes("vt-create-upload"));
assert.ok(page.includes("selectedFiles.map((file, index)"));
assert.ok(page.includes("setSelectedFiles(next)"));
assert.ok(page.includes("maxLength={2200}"));
assert.ok(page.includes("caption.length}/2200"));
assert.ok(page.includes('aria-label="Pie de foto"'));
assert.ok(page.includes("Publicar Reel"));
assert.ok(page.includes('"/rest/v1/post_media"'));
assert.ok(page.includes('"/rest/v1/posts"'));

assert.ok(page.includes('activeSubModal === "interaction_controls"'));
assert.ok(page.includes('activeSubModal === "accessibility"'));
assert.ok(page.includes('activeSubModal === "time_management"'));
assert.ok(page.includes("vicetagram_settings_"));
assert.ok(page.includes("setSettingsSearch(\"\")"));
assert.ok(page.includes("hiddenWords"));
assert.ok(page.includes("setDarkMode(e.target.checked)"));
assert.ok(page.includes("setMediaQuality(e.target.value)"));
assert.ok(page.includes("setAppLanguage(e.target.value)"));

console.log("OK: fondo, cinco estrellas con restricciones temporales, apelaciones, Auth, Realtime, WebRTC, RLS, Storage privado, Reels, historias en video, carruseles, visualizaciones, bloqueos, reportes y Mejores Amigos verificados.");
assert.match(globalCss, /\.vt-explore-tabs button,\s*\.vt-explore-account-actions button\s*\{\s*min-height:\s*44px;/, "Los controles de Explorar deben conservar objetivos táctiles de 44px.");
assert.ok(globalCss.includes(".vt-explore-tabs button:focus-visible"), "Las pestañas de Explorar deben mostrar foco visible.");
assert.ok(globalCss.includes(".vt-explore-account-actions button:focus-visible"), "Las acciones de perfiles en Explorar deben mostrar foco visible.");
assert.ok(globalCss.includes("touch-action: manipulation;"), "Los controles táctiles deben evitar demoras de doble toque.");

assert.ok(page.includes('className="vt-settings-row"'), "Las filas de Configuración deben conservar una clase accesible.");
assert.ok(page.includes('minHeight: "48px"'), "Las filas de Configuración deben conservar una altura táctil cómoda.");
assert.ok(page.includes('touchAction: "manipulation"'), "Las filas de Configuración deben responder de inmediato al tacto.");
assert.ok(globalCss.includes(".vt-settings-row:focus-visible"), "Las filas de Configuración deben mostrar foco visible.");
assert.match(globalCss, /\.vt-notification-filters button,\s*\.vt-profile-connections-tabs button\s*\{\s*min-height:\s*44px;/, "Los filtros de notificaciones y conexiones deben conservar controles táctiles de 44px.");
assert.match(globalCss, /\.vt-dm-composer button\s*\{\s*min-width:\s*44px;\s*min-height:\s*44px;/, "Los controles de mensajería deben conservar objetivos táctiles de 44px.");
assert.ok(globalCss.includes(".vt-notification-filters button:focus-visible"), "Los filtros de notificaciones deben mostrar foco visible.");
assert.ok(globalCss.includes(".vt-profile-connections-tabs button:focus-visible"), "Las pestañas de conexiones deben mostrar foco visible.");
assert.ok(globalCss.includes(".vt-story-rail"), "La fila de historias debe conservar su contenedor accesible.");
assert.match(globalCss, /\.vt-story-rail\s*>\s*button\s*\{[^}]*min-height:\s*100px;[^}]*touch-action:\s*pan-x;/s, "Los accesos de historias deben conservar objetivos táctiles y desplazamiento horizontal.");
assert.ok(globalCss.includes(".vt-story-rail > button:focus-visible"), "Los accesos de historias deben mostrar foco visible.");
assert.match(globalCss, /\.vt-reels-create,\s*\.vt-reel-open,\s*\.vt-reels \.vt-explore-empty button\s*\{[^}]*min-height:\s*44px;/s, "Los controles de Reels deben conservar objetivos táctiles de 44px.");
assert.ok(globalCss.includes(".vt-reel-open:focus-visible"), "El acceso para abrir Reels debe mostrar foco visible.");
assert.ok(globalCss.includes(".vt-reels-create:focus-visible"), "La acción para crear Reels debe mostrar foco visible.");
assert.ok(globalCss.includes(".vt-profile-connections-list {"), "La lista de conexiones del perfil debe conservar su contenedor desplazable.");
assert.match(globalCss, /\.vt-profile-connections-list\s*\{[^}]*-webkit-overflow-scrolling:\s*touch;[^}]*touch-action:\s*pan-y;/s, "La lista de seguidores y seguidos debe desplazarse verticalmente con fluidez en móviles.");
assert.match(globalCss, /\.vt-profile-connections-heading button,\s*\.vt-profile-connections-tabs button\s*\{[^}]*min-height:\s*44px;/s, "Los controles del panel de conexiones deben conservar objetivos táctiles de 44px.");
assert.ok(globalCss.includes(".vt-profile-connection-row:focus-visible"), "Las filas de conexiones deben mostrar foco visible.");
assert.ok(authCallback.includes("!requestedNext.startsWith(\"//\")"), "El callback de Auth debe rechazar destinos relativos que intenten iniciar una redirección externa.");
assert.ok(authCallback.includes("!requestedNext.includes(\"\\\\\")"), "El callback de Auth debe rechazar separadores invertidos que puedan evadir la validación de URL.");
assert.ok(authCallback.includes("candidate.origin === url.origin"), "El callback de Auth debe verificar el origen final antes de redirigir.");

assert.ok(loginPage.includes("function getSafeNextPath(value, origin)"), "El inicio de sesión debe validar el destino de retorno antes de navegar.");
assert.ok(loginPage.includes("destination.origin !== origin"), "El inicio de sesión debe impedir redirecciones a otros orígenes.");
assert.ok(loginPage.includes("router.replace(getSafeNextPath(next, window.location.origin))"), "El inicio de sesión debe usar la validación de destino segura.");

assert.ok(loginPage.includes("value.includes(String.fromCharCode(92))"), "El inicio de sesión debe rechazar separadores invertidos en el destino de retorno.");