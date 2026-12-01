# Prompt maestro — Vicetagram Direct Messages

Actúa como Staff/Principal Engineer full-stack especializado en Next.js App Router, React, Supabase Auth/Postgres/Storage/Realtime, WebRTC y seguridad de aplicaciones sociales.

## Objetivo
Convertir la mensajería actual de Vicetagram en una experiencia social inspirada en las capacidades de Instagram Direct, sin copiar marcas, assets ni código propietario. Preservar el login, perfiles, feed, historias y llamadas existentes. Trabajar exclusivamente en la rama `feature/dm-instagram-media-receipts`; nunca hacer push a `main`, merge ni desplegar producción sin aprobación explícita.

## Antes de modificar
1. Inspecciona el esquema real de Supabase, las columnas existentes, políticas RLS, buckets y publicación Realtime. No supongas que una columna o policy existe.
2. Audita `app/page.js`, `lib/supabase.js` y dependencias. Identifica los contratos de datos y puntos de integración.
3. No uses localStorage como fuente de verdad para mensajes, recibos, presencia o archivos.
4. No ocultes fallos con catch vacíos. Muestra errores recuperables y registra contexto sin secretos.
5. No expongas service-role keys al navegador. No debilites RLS ni uses URLs públicas para contenido privado.

## Funciones requeridas
- Texto con envío optimista seguro, estados pending/sent/delivered/read, reintento sin duplicados e idempotencia.
- Fotos: selector, vista previa, validación MIME/tamaño, compresión opcional, progreso, carga a bucket privado, signed URLs de corta duración y visualización segura.
- Notas de voz: MediaRecorder con permisos explícitos, grabar/pausar/cancelar, temporizador, preview, envío, reproducción, duración, waveform opcional y fallback por codecs compatibles. Liberar tracks y URLs al desmontar.
- Vistos: marcar como leído solo al abrir la conversación y cuando la pestaña esté visible; persistir read_at en servidor y mostrar “Visto” en los mensajes propios.
- Entregado: delivered_at o semántica documentada y consistente. Nunca confundir enviado con entregado.
- Escribiendo: presencia efímera por conversación con TTL, debounce/throttle, limpieza al cerrar/cambiar chat y expiración incluso si el navegador se cierra.
- Realtime: suscripciones filtradas por conversación, deduplicación por id, reconexión, cleanup y fallback polling con backoff.
- Reacciones emoji, responder/citar mensaje, copiar, eliminar según permisos, compartir publicación/perfil, selección múltiple y búsqueda dentro del chat.
- Bandejas Principal/General/Solicitudes, silenciar/bloquear, contador no leído y notificaciones con preferencias.
- Accesibilidad: teclado, labels, foco, lectores de pantalla, estados de carga y errores.
- Seguridad: RLS basada en participantes autenticados, validación de sender_id contra JWT, acceso a media solo a participantes, límites de tamaño/tipo, rate limiting y protección contra IDOR/XSS.
- Rendimiento: paginación cursor-based, no descargar todo el historial, lazy media, índices adecuados y evitar N+1.

## Modelo de datos esperado
Evolucionar `direct_messages` de forma retrocompatible. Campos sugeridos: `media_type`, `media_path`, `media_mime_type`, `media_size_bytes`, `duration_seconds`, `delivered_at`, `read_at`, `reply_to_id`, `client_message_id`. Ajustar nombres si el esquema real difiere. Crear tabla de presencia efímera con clave por emisor/destinatario y `typing_until`. Migraciones SQL idempotentes, índices y policies explícitas. No dejar policies permisivas de desarrollo en el estado final; diseñar y probar la transición sin bloquear cuentas legítimas.

## Arquitectura e implementación
- Extraer lógica de chat a módulos/hooks pequeños en vez de seguir creciendo un único componente monolítico.
- Usar Supabase Realtime para eventos durables y Broadcast/Presence para eventos efímeros cuando sea apropiado.
- Las operaciones de lectura/escritura deben ser atómicas y autorizadas en servidor.
- Los archivos privados se sirven mediante signed URLs temporales; nunca asumir que bucket público equivale a privacidad.
- Conservar los mensajes antiguos de texto y migrarlos con defaults.
- Las funciones no soportadas por el esquema no deben mostrarse como terminadas.

## Pruebas obligatorias
1. Dos cuentas reales en dos sesiones/navegadores.
2. Texto en ambos sentidos, recarga, reconexión offline/online y duplicados.
3. Visto solo tras abrir el chat; no visto si solo llega notificación.
4. Escribiendo aparece y desaparece por TTL; cerrar pestaña limpia eventualmente.
5. Foto: formatos válidos, formato falso, tamaño excesivo, URL expirada, usuario ajeno.
6. Voz: permisos concedidos/denegados, detener, cancelar, recargar, codecs Safari/Chrome, audio corrupto.
7. RLS: usuario tercero no puede leer, insertar, modificar ni descargar mensajes/archivos ajenos.
8. Build, lint si está configurado, type/syntax check, y revisión de diff.

## Criterio de salida
No declarar “completo” por compilar. Entregar resumen de archivos, migraciones, variables y acciones manuales requeridas, pruebas ejecutadas con resultado real y limitaciones conocidas. Crear PR draft hacia la rama de integración, sin merge ni producción. Ante cualquier incertidumbre de esquema, detener la parte dependiente y pedir evidencia en vez de inventar.
