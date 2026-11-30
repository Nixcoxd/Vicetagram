# Vicetagram 2.0 — Auditoría técnica y plan de ejecución

Fecha: 2026-11-30

## Base preservada

- Repositorio: `Nixcoxd/Vicetagram`.
- Rama base: `repair/vicetagram-production-auth`.
- Commit base: `0fa1adddd0fe5c242709dc40ff7809ec91cce433`.
- Proyecto Vercel: `vicetagram-9wtu`.
- Supabase objetivo: `Vicetagram2.0` (ref `tmqnjnkgefzgrmlxkplg`).
- Esta auditoría no ejecutó SQL, no cambió políticas y no alteró datos.
- El trabajo futuro debe conservar `public/login-bg.jpg` y el uso de `LOGIN_BG_SRC = "/login-bg.jpg"`.

## Hallazgos del repositorio

1. La versión desplegada usa Next.js 14.2.15 y React 18.3.1.
2. La lógica principal está concentrada en `app/page.js` (aprox. 6.9k líneas).
3. El proyecto no contiene suite de pruebas ni scripts de lint/test en `package.json`.
4. La autenticación de la rama desplegada usa endpoints REST de Supabase y tokens en `sessionStorage`; el usuario confirmó que el inicio de sesión funciona.
5. La rama `main` contiene una variante SSR con middleware y página `/login`, pero esa pantalla no conserva el fondo original y el árbol de esa rama no incluye `public/login-bg.jpg`. No mezclarla directamente con la base de Production.
6. El componente de estrellas aplica valores de 0 a 6 y bloquea al llegar a 6, pero la presentación usa `max=5` y texto `/5`. El rediseño debe mantener intacta la regla de negocio.
7. Mensajería ya contiene persistencia REST, adjuntos en `dm-media`, grabación `MediaRecorder`, campos de entrega/lectura e indicador de escritura. La sincronización principal sigue usando consultas periódicas y parte del estado de bandeja vive en almacenamiento local.
8. El flujo de llamadas usa `RTCPeerConnection`, pero tiene fallback simulado y marca la llamada como conectada por temporizador. Eso no debe considerarse una llamada real.
9. El inventario de tablas compartido por el usuario incluye `profiles`, `posts`, `comments`, `stories`, `friend_requests`, `call_signals`, `direct_message_presence` y `direct_messages`; buckets `captures` público y `dm-media` privado.
10. El último diagnóstico compartido mostró políticas permisivas de desarrollo en perfiles, publicaciones, comentarios, historias, solicitudes y señalización de llamadas. Deben reemplazarse por políticas por propietario/participante antes de producción.
11. La migración que existe en `main` presupone campos que no coinciden con el último esquema compartido (`username`, `user_id`, `stars`, `blocked_until`, etc.). No aplicarla hasta reconciliar esquema y migraciones reales.

## Limitación de auditoría de base de datos

La conexión de herramientas Supabase no permitió leer el proyecto en esta sesión (permiso denegado). Los hallazgos de esquema y RLS se basan en el diagnóstico más reciente compartido por el propietario. Antes de crear migraciones se requiere lectura autorizada y comparación con `information_schema`, `pg_policies`, Storage y el historial de migraciones.

## Plan de implementación

### Fase 1 — Preservación y línea base
- Trabajar desde esta rama, derivada del commit desplegado.
- No modificar el fondo, autenticación funcional, tablas ni datos.
- Registrar hashes de recursos protegidos y mantener Production intacto.

### Fase 2 — Diseño y estructura
- Crear pruebas de humo y verificación de build.
- Extraer componentes y servicios del archivo principal sin cambiar comportamiento.
- Rediseñar las seis estrellas en seis niveles visibles, tooltips y animaciones; conservar el bloqueo en el nivel 6.

### Fase 3 — Red social
- Completar feed, likes, comentarios, guardados, seguidores, perfiles, historias y explorar.
- Agregar únicamente estructuras aditivas que falten, con índices y políticas revisadas.

### Fase 4 — Mensajería
- Añadir Realtime con reconexión, deduplicación, paginación y estados persistentes.
- Verificar identidad inmutable, participantes y acceso al bucket privado.
- Probar mensajes, adjuntos, voz, recibos y presencia con dos cuentas.

### Fase 5 — Multimedia y llamadas
- Completar Reels y metadatos multimedia.
- Eliminar estados de llamada simulados; implementar negociación WebRTC verificable, permisos, TURN y manejo de desconexión.

### Fase 6 — Seguridad y configuración
- Reconciliar Auth–perfil y RLS por recurso.
- Sustituir políticas abiertas solo después de pruebas de regresión.
- Completar preferencias persistentes, privacidad, bloqueos y notificaciones.

### Fase 7 — QA y Preview
- Build limpio, pruebas unitarias/integración/E2E, pruebas con dos cuentas, revisión de Storage/RLS y responsive.
- Mantener los despliegues en Preview durante validación.

### Fase 8 — Producción
- No publicar cambios en Production hasta que todas las pruebas críticas estén aprobadas y el propietario valide el Preview.

## Criterios de no regresión

- `public/login-bg.jpg` permanece byte a byte idéntico.
- Login, registro, recuperación y sesión continúan funcionando.
- Mensajes existentes e historial no se pierden.
- No se borran tablas, registros ni buckets.
- No se usan claves service_role en cliente.
- Ninguna función se marca completa solo por existir su interfaz.

## Ejecución posterior a la autorización (2026-11-30)

- Se intentó leer el proyecto Supabase objetivo `tmqnjnkgefzgrmlxkplg` con las herramientas de gestión; todas las operaciones de lectura devolvieron `You do not have permission to perform this action`.
- La enumeración de organizaciones/proyectos solo devuelve la organización `Vicetagram` y el proyecto antiguo `Vicetagram` (`hbxfbyrwdsuvxjaftmzg`). No devuelve `Vicetagram2.0`. Por seguridad, no se usó ni modificó el proyecto antiguo.
- Se añadió `scripts/check-preservation.mjs`, que valida el hash Git blob SHA-1 del fondo original, la ruta de acceso, la presentación de seis estrellas y el umbral de bloqueo.
- `npm run build` ejecuta primero esa verificación de preservación y solo después `next build`.
- El despliegue Preview con la versión de estos checks está en cola: `dpl_2bcuXjLNjxw2M9zmdjgjbmW8M9n9`. No se ha publicado en Production.
- La siguiente etapa de Supabase queda bloqueada hasta que la conexión de Supabase conceda acceso al proyecto `tmqnjnkgefzgrmlxkplg`. No ejecutar migraciones ni cambiar RLS mientras ese acceso no esté disponible.


## Avance de implementación Realtime (2026-11-30)

- Se añadió suscripción Supabase Realtime a `direct_messages` para eventos donde la sesión activa es emisor o destinatario.
- Se conserva polling de respaldo cada 10 segundos para mensajes y cada 2,5 segundos para señalización de llamadas.
- La limpieza de la suscripción se ejecuta al cambiar de sesión/pantalla o desmontar el componente.
- Se amplió `scripts/check-preservation.mjs` para verificar ambas suscripciones, limpieza del canal y polling de respaldo.
- Commit de código: `262c3e4c2aaeb34fc4ef03f5e662b9cdc656a486`. Preview de ese commit completó el build Next.js correctamente.
- Pendiente: prueba funcional con dos cuentas conectadas al proyecto Supabase objetivo; verificar permisos Realtime y entrega/lectura desde navegador.


## Endurecimiento de endpoints heredados (2026-11-30)

- Se retiró `app/api/auth-2fa/route.js`: no tenía referencias desde la interfaz, guardaba contraseñas en texto plano, confiaba en un identificador del cliente y contenía una URL de Supabase ajena/incorrecta.
- Se retiró `app/api/verify-capture/route.js`: no tenía referencias desde la interfaz, aceptaba el handle desde el cliente, podía usar service_role sin autenticar la solicitud y escribía columnas incompatibles con el esquema confirmado.
- La autenticación vigente permanece en Supabase Auth desde el cliente con JWT de sesión; no se cambió ni se reinició ninguna cuenta.
- El script de preservación ahora verifica que ambos endpoints heredados permanezcan ausentes.
- Estos cambios están únicamente en la rama Preview; no se publicaron en Production.


## Corrección de estado de llamadas WebRTC (2026-11-30)

- Se eliminó la transición automática a `connected` después de dos segundos.
- La interfaz ahora distingue `ringing_out`, `ringing_in` y `connecting`; solo marca `connected` cuando `RTCPeerConnection.connectionState` confirma la conexión.
- Se requiere permiso real de micrófono/cámara y soporte WebRTC; ya no se presenta una llamada simulada como una llamada activa.
- Se agregó limpieza de la señalización si falla la creación de una llamada saliente y vista previa local para videollamadas.
- Pendiente para producción: configurar TURN administrado, validar conectividad entre redes distintas y probar audio/video entre dos cuentas y navegadores. STUN por sí solo no garantiza conectividad en todas las redes.
- El script de preservación comprueba que no se reintroduzcan estados simulados ni la conexión automática por temporizador.


## Presencia de escritura en tiempo real (2026-11-30)

- Se añadió suscripción Realtime a `direct_message_presence` para actualizar el indicador de escritura al recibir eventos dirigidos a la sesión activa.
- Se conserva polling de respaldo, ahora cada 10 segundos en lugar de cada 1,6 segundos.
- La suscripción se limpia y vuelve a crear al cambiar de cuenta o conversación.
- Pendiente: validar en Preview con dos cuentas que `direct_message_presence` esté incluida en `supabase_realtime` y que sus políticas permitan los eventos necesarios.


## Preparación de Auth y seguridad de llamadas (2026-11-30)

- Se preparó `supabase/migrations/202611300001_vicetagram_signup_and_call_signals_security.sql` para el esquema compartido: usa `profiles.player_id`, `email`, `display_name`, `account_type` y `auth_user_id`; no usa columnas heredadas `username`/`user_id`.
- La migración crea perfiles nuevos al registrarse en Supabase Auth, sin vincular perfiles legados por correo antes de verificarlo. La vinculación de perfiles existentes continúa usando el RPC autenticado `claim_my_vicetagram_profile`.
- La migración elimina la política abierta `allow_all_call_signals_dev`, limita la señalización a participantes y protege campos de identidad, SDP, candidatos ICE y transiciones de estado.
- El cliente ya no consulta perfiles por correo antes del registro; Auth y el índice único del servidor resuelven la unicidad sin exponer correos.
- La migración está preparada en el repositorio, pero NO se ha ejecutado. Antes de aplicarla manualmente hay que confirmar en Supabase que `call_signals.ice_candidates` es JSONB, que existen `duration_seconds` y las columnas de perfil esperadas, y que no hay otros triggers de alta de perfil que dupliquen la creación.


## Actualización de dependencias de seguridad (2026-11-30)

- Se actualizó Next.js de `14.2.15` a `16.4.6` y React/React DOM de `18.3.1` a `19.3.1`.
- Next.js 14 figura como versión no soportada; Next.js 16 está en Active LTS según la política oficial. La actualización reduce exposición a vulnerabilidades conocidas de versiones antiguas.
- El script de preservación ahora exige esas versiones para evitar regresiones de dependencias.
- GitHub Actions para el commit `002d9f9` completó instalación, pruebas de preservación y build Next.js con resultado SUCCESS.
- Vercel alcanzó el límite diario de 100 despliegues; no se intentó promover ni modificar Production.


## Privacidad de perfiles, solicitudes privadas y Storage (2026-11-30)

- Se añadió soporte real para cuentas privadas: seguir una cuenta privada crea una solicitud pendiente; el destinatario puede aceptarla o rechazarla desde el Centro de notificaciones.
- Los perfiles se consultan con columnas explícitas; las respuestas del cliente ya no solicitan `email`, `auth_user_id` ni dependen de `profiles.created_at`.
- Los archivos nuevos se guardan en carpetas por propietario: `<player_id>/avatars/`, `<player_id>/stories/` y `<player_id>/posts/`.
- Se preparó `supabase/migrations/202611300002_vicetagram_core_rls_storage.sql`: reemplaza políticas abiertas de perfiles, publicaciones, comentarios, historias y solicitudes; limita lectura de publicaciones/historias según privacidad y seguidores aceptados; restringe uploads de `captures` a carpetas del propietario; bloquea nuevas publicaciones/mensajes/llamadas/presencia de cuentas baneadas.
- La migración reserva la moderación de estrellas/ban a un RPC que exige `is_owner=true` o `role='owner'`. No asigna propietario ni cambia la cuenta `NixcoxD`.
- La migración también limita el bucket `captures` a 20 MB y MIME JPEG/PNG/WEBP. La lectura pública de los archivos permanece habilitada.
- Ambas migraciones nuevas siguen preparadas en el repositorio y NO se han ejecutado en Supabase. Antes de aplicarlas manualmente, revisar los tipos reales de columnas, políticas existentes, secuencias y triggers. La aplicación requiere que el proyecto objetivo sea `Vicetagram2.0`.


## Interacciones persistentes (2026-11-30)

- Se preparó `supabase/migrations/202611300003_social_interactions.sql` para `post_likes` y `saved_posts`, con claves únicas, RLS por usuario y lectura de likes solo para publicaciones visibles.
- El cliente sincroniza los Me gusta, sus contadores y publicaciones guardadas con Supabase; los Me gusta reciben actualizaciones Realtime. En el primer inicio de sesión después de aplicar la migración, intenta importar los IDs locales con inserción idempotente para evitar duplicados. Si la migración todavía no está aplicada, la interfaz conserva el respaldo local e informa que la sincronización está pendiente.
- Las notificaciones de Me gusta/comentarios/respuestas de historia que se mostraban al propio autor fueron retiradas; el sistema de notificaciones persistentes para el destinatario sigue pendiente. Las alertas locales de mensajes y llamadas se conservan.
- La migración 003 de interacciones está preparada y NO se ha ejecutado en Supabase.


## Notificaciones persistentes (2026-11-30)

- Se preparó `supabase/migrations/202611300004_notifications.sql`: tabla privada por destinatario y notificaciones generadas por eventos de likes, comentarios, solicitudes/seguimientos, mensajes y llamadas.
- El cliente sincroniza el Centro de notificaciones con Supabase Realtime, aplica las preferencias y filtros locales de cuentas bloqueadas/silenciadas y marca todas como leídas en el servidor.
- Si la migración todavía no se aplica, las alertas locales de mensajes y llamadas conservan su respaldo en el navegador.
- La migración 004 de notificaciones está preparada y NO se ha ejecutado.


## Reels y publicaciones de video (2026-11-30)

- El compositor acepta MP4 y WebM hasta 100 MB; el filtro visual de capturas no se aplica a videos.
- Se preparó `supabase/migrations/202611300005_video_reels.sql`: columnas `media_type`/`video_url`, bucket `reels`, permisos de subida/borrado por propietario y límite de 100 MB.
- Los Reels se muestran en el feed, cuadrículas de perfil y pestaña Reels con reproducción inline; al borrar una publicación se intenta eliminar también su archivo.
- La lectura del bucket `reels` se mantiene pública por compatibilidad inicial. Al igual que `captures`, esto no ofrece aislamiento completo de medios de perfiles privados; falta migrar ambos a buckets privados y URLs firmadas.
- La migración 005 de Reels está preparada y NO se ha ejecutado.


## Medios privados y URLs firmadas (2026-11-30)

- Se preparó `supabase/migrations/202611300006_private_media_storage.sql`: buckets privados `captures-private` y `reels-private`; lectura de avatares autenticada y lectura de posts/historias/Reels solo para perfiles visibles y seguidores aceptados.
- Las nuevas subidas de avatares, publicaciones, historias y Reels se guardan como referencias de objeto, no como URL pública. El cliente solicita URLs firmadas con expiración de 24 horas al cargar el contenido.
- Las URLs públicas antiguas de `captures`/`reels` siguen funcionando para no romper contenido existente. Esos archivos antiguos no quedan protegidos hasta copiarlos a los buckets privados y actualizar sus referencias; la migración no borra ni mueve archivos.
- La migración 006 de medios privados está preparada y NO se ha ejecutado.


## Publicaciones en carrusel (2026-11-30)

- El compositor permite seleccionar hasta 10 imágenes PNG/JPG/WEBP para una publicación, o un único video MP4/WEBM.
- Se preparó `supabase/migrations/202611300007_post_carousels.sql`: tabla `post_media`, orden de medios, RLS de propietario/visibilidad y limpieza al eliminar la publicación.
- El feed y el detalle de publicación permiten navegar las imágenes anterior/siguiente; las cuadrículas de perfil muestran la primera imagen.
- Los medios del carrusel se guardan en `captures-private` y usan URLs firmadas.
- La migración 007 de carruseles está preparada y NO se ha ejecutado.


## Visualizaciones de historias (2026-11-30)

- Se preparó `supabase/migrations/202611300008_story_views.sql`: una vista por cuenta/historia, RLS para que el espectador vea su propio recibo y el dueño vea todos los espectadores de sus historias activas.
- Abrir una historia registra la visualización una sola vez; el dueño ve el contador y recibe actualizaciones Realtime.
- La migración 008 de vistas está preparada y NO se ha ejecutado.


## Bloqueos y reportes (2026-11-30)

- Se preparó `supabase/migrations/202611300009_blocks_and_reports.sql`: bloqueos persistentes, reportes con motivos y detalles, RLS y RPC de revisión exclusiva para el propietario.
- Bloquear una cuenta restringe perfiles, publicaciones, historias, mensajes, presencia, llamadas y medios compartidos en ambas direcciones; se eliminan las solicitudes de seguimiento existentes.
- El perfil permite bloquear/desbloquear y enviar reportes. La lista de bloqueos se sincroniza con Supabase y Realtime.
- No se asigna el rol propietario. La revisión de reportes por RPC solo funciona después de que el propietario autorizado exista.
- La migración 009 de bloqueos/reportes está preparada y NO se ha ejecutado.


## Mejores Amigos persistentes (2026-11-30)

- Se preparó `supabase/migrations/202611300010_close_friends.sql`: lista privada `close_friends`, columna `stories.close_friends_only` y políticas de lectura para tabla y archivos.
- La lista se sincroniza entre dispositivos y en Realtime. Las historias marcadas como solo Mejores Amigos se sirven únicamente al dueño y a los miembros de su lista; la regla se aplica también al objeto privado de Storage.
- La migración 010 de Mejores Amigos está preparada y NO se ha ejecutado.


## TURN para llamadas WebRTC (2026-11-30)

- Se añadió `app/api/turn-credentials/route.js`: verifica el JWT de Supabase y, si TURN está configurado, genera credenciales coturn temporales con HMAC-SHA1; nunca envía el secreto compartido al navegador.
- Las llamadas de audio y video solicitan la lista ICE al endpoint; si TURN no está configurado o no responde, conservan el fallback STUN.
- Configuración manual pendiente en Vercel (`vicetagram-9wtu` y Preview): `TURN_URL` (una o varias URLs TURN separadas por comas), `TURN_SHARED_SECRET` (secreto coturn, solo servidor), opcional `TURN_TTL_SECONDS` (300–86400, predeterminado 3600) y `STUN_URLS` opcional. No usar prefijo `NEXT_PUBLIC_` para el secreto.
- Si existe `SUPABASE_SERVICE_ROLE_KEY` solo en el entorno servidor, el endpoint también comprueba que el perfil exista y no esté suspendido; nunca expone esa clave.
- No se incluye un servidor TURN ni credenciales de proveedor; la conexión seguirá usando STUN hasta configurar un servicio TURN compatible.


## Visualizaciones de Reels (2026-11-30)

- Se preparó `supabase/migrations/202611300011_post_views.sql`: una visualización única por cuenta/Reel, visible para el espectador y contador completo para el dueño; limpieza al eliminar el post y publicación Realtime.
- La app registra la primera reproducción real del video, no la simple aparición de una miniatura.
- La migración 011 de vistas de Reels está preparada y NO se ha ejecutado.


## Texto y reacciones de historias (2026-11-30)

- La migración 010 también persiste `stories.story_text` (máximo 1000 caracteres), para que las historias de texto/caption se sincronicen entre dispositivos.
- El visor permite respuestas y reacciones rápidas (❤️ 😂 🔥 😍 👏), enviadas como mensajes directos persistentes al autor de la historia.


## Historias en video y revisión de migraciones (2026-11-30)

- El compositor de historias acepta imágenes PNG/JPG/WEBP (20 MB) y videos MP4/WEBM (100 MB); el visor reproduce videos inline.
- Las historias de video se guardan en `reels-private` con referencia privada `video_url`, y las imágenes en `captures-private`. El campo `media_type` identifica el contenido.
- Se corrigieron delimitadores dollar-quoted de PostgreSQL en migraciones 003, 009 y 010. Antes de la corrección, esas funciones/bloques DO no eran SQL válido.
- Se añadió cobertura de preservación para la publicación y visualización de historias de video.


## Estado de ejecución — 30-11-2026 (actualizado)

### Supabase definitivo: aplicado
Se aplicaron en el proyecto `Vicetagram` (`hbxfbyrwdsuvxjaftmzg`, región `us-east-1`) las migraciones de producto 001–011, el puente de compatibilidad de esquema, la retirada de políticas RLS permisivas heredadas, el bloqueo de la tabla antigua `post_comments`, la eliminación del índice redundante y la retirada del trigger duplicado de Auth. La tabla `comments` es la usada por la interfaz. Se verificó que queda un único trigger de alta de usuario y que Supabase no reporta hallazgos críticos.

### Vercel: variables corregidas; despliegue pendiente
En el proyecto `vicetagram-9wtu` se corrigieron `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` para que apunten al proyecto Supabase definitivo `hbxfbyrwdsuvxjaftmzg`, en Preview, Production y Development. Los despliegues ya existentes conservan sus variables de compilación anteriores hasta una nueva compilación. Vercel rechazó el siguiente despliegue por el límite diario gratuito de 100 despliegues (reintento disponible en 24 horas); no se cambió el plan ni se promovió Production.

### Validación
El commit `d529423b03b48afd561c3f6178ba4d4672a66a1b` completó las dos comprobaciones de GitHub Actions con SUCCESS. La cabeza posterior `72ec7c70eb6715fdad10000892af97fe32eaf668` tiene una nueva ejecución CI en curso al momento de este registro.

### Pendiente manual antes de Production
- Esperar el restablecimiento de la cuota Vercel y desplegar la cabeza más reciente como Preview; validar que conecta al Supabase correcto.
- Ejecutar pruebas de registro/login y flujos entre dos cuentas, especialmente mensajería, recibos, privacidad, historias, Reels, reportes y llamadas.
- Configurar un proveedor TURN y cargar `TURN_URL` y `TURN_SHARED_SECRET` como variables privadas de servidor.
- Copiar los medios históricos de los buckets públicos `captures` y `reels` a los buckets privados y actualizar referencias; los buckets antiguos permanecen públicos temporalmente para no romper enlaces existentes.
- Completar edición avanzada de Reels y pruebas físicas en móvil/tablet/escritorio.
- Tras las validaciones, fusionar PR #3 (repair a main) y luego PR #4 (feature a repair), o resolver conflictos si GitHub los mantiene.
