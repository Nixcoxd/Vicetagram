# Estado de implementación — DM media / receipts

Rama: `feature/dm-instagram-media-receipts`

## Código agregado en la rama
- Claim de perfil con auth.uid() y correo verificado mediante RPC.
- RLS de mensajes por participantes, protección de campos inmutables mediante trigger.
- Campos de media, read/delivered receipts, reply reference e idempotency key.
- Bucket privado `dm-media` y policies de objetos por carpetas emisor/destinatario.
- Upload de fotos JPG/PNG/WEBP (12 MB máx.) y audio (20 MB máx.) desde el chat.
- Notas de voz con MediaRecorder y liberación de tracks al detener/cancelar.
- URLs firmadas de 15 minutos cacheadas por 14 minutos en memoria.
- Recibos persistidos de entregado/visto.
- Indicador “está escribiendo” con TTL y polling corto de la tabla de presencia.
- UI de foto, grabación de voz, reproductor de audio e indicador de escritura.

## Acciones Supabase
La migración inicial `202611290001_dm_media_presence.sql` contiene el esquema, función de claim, RLS y bucket privado.
Si ya se ejecutó antes del commit que añadió grants, ejecutar también:
`202611290002_dm_presence_grants.sql`

## Limitaciones y verificaciones pendientes
- No se ejecutó build/lint automatizado desde este entorno; el repositorio no reportó workflows CI para el último commit consultado.
- No se hizo prueba de navegador con dos cuentas después de estos cambios.
- La grabación depende de permisos y codecs disponibles en el navegador; validar Chrome y Safari.
- La tabla de presencia usa polling (no Supabase Broadcast/Presence).
- Aún no se implementaron reacciones múltiples, respuestas en UI, borrar para ambos, reenviar/compartir, búsqueda, bandejas, notificaciones push ni grupos.
- El estado “entregado” significa que la sesión del destinatario sincronizó el mensaje; no equivale a confirmación de lectura.
- El historial todavía se obtiene sin paginación cursor-based y la app conserva más lógica de chat en `app/page.js` de lo deseable.
- Las políticas de perfiles generales de desarrollo y otros recursos del proyecto requieren una auditoría independiente; no afirmar que toda la app sea segura para producción.
- No fusionar ni desplegar producción hasta build, revisión de RLS y pruebas de abuso con una tercera cuenta.

## Prueba manual recomendada
1. Iniciar sesión con dos cuentas distintas en dos navegadores.
2. Enviar texto en ambos sentidos y comprobar estados Entregado/Visto.
3. Enviar una foto JPG y comprobar que solo los participantes pueden abrirla.
4. Grabar, cancelar y enviar una nota de voz; comprobar reproducción.
5. Escribir desde una cuenta y comprobar que el indicador aparece y desaparece en la otra.
6. Probar permisos de micrófono denegados, archivos grandes y usuario tercero.
7. Recargar ambas sesiones y confirmar persistencia.
