# Auditoría inicial — Vicetagram Direct Messages

Base inspeccionada: rama `fix/mensajeria-autenticacion`, archivo `app/page.js`, `lib/supabase.js` y `package.json`.

## Estado observado
- Aplicación Next.js 14 / React 18; la lógica de mensajería vive dentro del componente cliente de `app/page.js`.
- Mensajes guardados en `public.direct_messages` con `sender_id`, `recipient_id`, `body`, `liked`, `created_at`.
- Los mensajes se sincronizan con polling aproximado de 2.5 segundos; no se observó una suscripción Realtime de mensajes en el flujo revisado.
- Los estados de leído/no leído visibles en la interfaz se mantienen en parte en localStorage; no son recibos persistentes por mensaje.
- El texto de cada mensaje se agrupa desde `body`; no hay un contrato de adjuntos persistidos para imágenes/audio en el flujo revisado.
- La interfaz muestra “Enviado” como estado básico; no hay evidencia de un recibo de lectura remoto.
- No se encontró dependencia de grabación de audio ni implementación de MediaRecorder en el paquete revisado.
- `direct_messages` y perfiles tienen políticas de desarrollo permisivas conocidas en el proyecto. No deben ampliarse ni considerarse seguras para producción.

## Bloqueador de seguridad que debe resolverse primero
La identidad de chat actual usa `profiles.player_id` (texto). En el esquema observado, `profiles.id` no coincide necesariamente con `auth.users.id`. Por tanto, no es seguro autorizar acceso usando solo el handle enviado por el navegador ni `user_metadata.player_id`, que es editable por el usuario. Antes de implementar policies de participantes se requiere una relación inmutable y verificada entre `auth.uid()` y el perfil/handle.

## Trabajo de esta rama
1. Prompt maestro con alcance funcional, arquitectura, criterios de aceptación y pruebas.
2. Migración aditiva para metadatos de media, recibos, idempotencia, presencia y bucket privado.
3. La migración deja presencia sin policies y el bucket privado sin policies intencionalmente: es default-deny hasta que se implemente el mapeo inmutable de identidad y un endpoint autenticado de media.
4. No se cambia `main`, no se fusiona y no se afirma que las funciones estén implementadas.

## Siguiente etapa de implementación
- Crear mapeo inmutable auth user ↔ profile.
- Diseñar RLS de mensajes y recibos por participante y retirar las policies abiertas de desarrollo con pruebas de regresión.
- Implementar APIs de media firmada y subida/descarga con verificación de membresía.
- Luego implementar UI de foto/voz, recibos, typing, realtime y acciones.
