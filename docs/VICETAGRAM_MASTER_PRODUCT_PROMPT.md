# Prompt maestro de producto — Vicetagram

## Objetivo
Evolucionar Vicetagram hasta ofrecer una experiencia social móvil completa, familiar y de alta calidad, con paridad funcional en los flujos habituales de Instagram, sin copiar marcas, logotipos, ilustraciones, tipografías propietarias ni recursos protegidos. Mantener la identidad visual propia de Vicetagram.

## Principios obligatorios
1. Trabajar sobre la rama `feat/supabase-auth`; no modificar `main` ni publicar a producción sin autorización explícita.
2. Antes de cada cambio, inspeccionar los componentes, esquemas Supabase, políticas RLS, migraciones y flujos existentes. No duplicar funciones.
3. No borrar usuarios, publicaciones, mensajes, archivos ni datos de Supabase. Proteger especialmente la cuenta propietaria `Nixcoxd`.
4. No exponer claves de servicio, tokens, contraseñas ni secretos en cliente o repositorio. Usar variables de entorno y cliente Supabase adecuado para servidor/cliente.
5. Toda función visible debe funcionar realmente: estados de carga, vacío, error, éxito, persistencia, validación, accesibilidad y permisos. No dejar botones decorativos ni simulaciones presentadas como reales.
6. Respetar el diseño responsive, móvil primero, y accesibilidad WCAG: foco visible, etiquetas, contraste, áreas táctiles y soporte de teclado/lector de pantalla.
7. Usar iconos SVG consistentes de trazo, con tamaños y grosores coherentes. Crear un sistema de iconos propio para Inicio, Explorar, Reels, Crear, Mensajes, Notificaciones, Perfil, Me gusta, Comentarios, Compartir, Guardar, Más, Atrás, Cámara, Galería, Audio, Videollamada, Ajustes y cerrar. No usar emojis como sustitutos de iconos de navegación.
8. Mantener identidad propia: paleta, wordmark y recursos de Vicetagram. Inspirarse en patrones de interacción comunes, no reproducir assets o branding de Instagram.
9. Preferir componentes reutilizables y separar UI, lógica, acceso a datos y validación. Evitar componentes monolíticos.
10. Cada cambio debe compilar y tener pruebas razonables. No afirmar que una función está lista sin comprobarla.

## Alcance de paridad funcional solicitado
El objetivo del propietario es que Vicetagram tenga, en la práctica, el conjunto amplio de funciones que una persona espera de Instagram, adaptadas a una comunidad gamer centrada en GTA 6 Online. No reducir el producto a un feed básico ni interpretar "inspirado" como solo compartir fotos. Construir equivalentes funcionales propios para:
- Feed principal, publicaciones de una o varias fotos/videos, carruseles, borradores, edición, archivo, eliminación, comentarios, likes, respuestas, menciones, hashtags, ubicación opcional, compartir, guardar, colecciones, reposts y reportes.
- Historias con texto, fotos, clips, stickers interactivos, encuestas, preguntas, enlaces cuando estén permitidos, música/audio cuando exista licencia e integración disponible, reacciones, respuestas, vistas, mejores amigos, archivo y destacadas.
- Reels/video corto: creación y edición básica, portada, recorte, audio autorizado, subtítulos, borradores, feed vertical, likes, comentarios, compartir, guardar y métricas para el creador.
- Mensajería: chats individuales y grupales, solicitudes, bandejas, texto, multimedia, voz, respuestas, reacciones, edición/eliminación, mensajes temporales si se implementan con reglas claras, compartir publicaciones, indicadores de envío/entrega/lectura, escribiendo, búsqueda, llamadas de voz/video si se habilita infraestructura real.
- Perfiles públicos/privados, biografía, avatar, enlaces, publicaciones, seguidores/seguidos, insignias comunitarias, estadísticas y controles de privacidad.
- Explorar/búsqueda, recomendaciones, hashtags, tendencias, cuentas sugeridas y contenido por categorías.
- Notificaciones, actividad, menciones, etiquetas, controles de comentarios, bloqueo, restricción, silencio, reportes y moderación.
- Notas/estados breves, transmisiones en vivo y canales/grupos de difusión solo si se puede construir y operar con infraestructura real, moderación y controles de seguridad; no mostrar accesos falsos.
- Herramientas de creador: borradores, archivo, insights básicos, gestión de publicaciones y preferencias de audiencia.

Adaptación gamer obligatoria: gamertag, plataforma (PlayStation/Xbox/PC), crew/clan, estilo de juego, rol/actividad, búsqueda de compañeros, publicaciones etiquetadas por GTA Online, clips de partidas, capturas, eventos comunitarios y reclutamiento de crews. No afirmar integración oficial con Rockstar/GTA 6 ni acceso a estadísticas del juego sin API o autorización verificable. Permitir contenido gamer general además de GTA 6 para que la comunidad pueda crecer.

La paridad significa equivalencia de flujos y resultados, no copiar el código, marca, logotipo, assets, textos, diseños propietarios ni suplantar Instagram. Priorizar primero los recorridos esenciales y luego completar el catálogo sin sacrificar seguridad, rendimiento ni accesibilidad.

## Experiencia y módulos requeridos

### Navegación y diseño adaptable
- Barra inferior móvil con Inicio, Explorar, Crear, Reels y Perfil; acceso claro a Mensajes y Actividad.
- Navegación lateral o superior adaptada a escritorio.
- Safe areas iOS/Android, teclado virtual, orientación vertical/horizontal, tamaños desde 320 px, scroll y modales usables.
- PWA instalable con manifest válido, iconos adecuados, tema, modo standalone y estados offline informativos.

### Feed
- Feed cronológico y/o recomendado con paginación incremental.
- Publicaciones con autor, avatar, fecha, imagen/video, texto, ubicación opcional y menú contextual.
- Me gusta, comentarios, compartir, guardar, repostear y reportar; persistidos en Supabase con feedback inmediato y reconciliación de errores.
- Doble toque opcional para indicar Me gusta, accesibilidad equivalente mediante botón.
- Estados de carga, sin publicaciones, contenido eliminado y error de red.

### Historias
- Carrusel de historias, anillo para no vistas, progreso, pausas, navegación y expiración.
- Crear historia desde cámara/galería, texto y medios permitidos; audiencia y mejores amigos.
- Responder y reaccionar; vistas disponibles solo para el propietario.
- Guardar destacadas con portadas y administración.

### Reels y multimedia
- Feed vertical con reproducción controlada, pausa, mute, subtítulos cuando existan y carga eficiente.
- Subida de imágenes/video con validación de tipo y tamaño, vista previa, progreso y cancelación.
- No afirmar detección anti-IA o moderación si no existe un servicio verificable.

### Mensajes directos
- Bandejas, búsqueda, solicitudes, conversaciones, envío de texto, imágenes, video y notas de voz.
- Reacciones, respuestas a mensaje, edición/eliminación según reglas, reenvío y compartir publicaciones.
- Estados enviado, entregado y leído; indicador escribiendo; presencia solo si está implementada y protegida.
- Paginación, orden estable, reintentos y sincronización realtime si RLS y canales lo permiten; polling solo como fallback.
- Audio: permisos explícitos, grabación, cancelar, previsualizar, duración y reproducción accesible.
- Seguridad: solo participantes pueden leer/escribir; validar remitente en servidor y aplicar RLS restrictiva.

### Perfiles y relaciones
- Perfil propio y ajeno, avatar, biografía, publicaciones, seguidores/seguidos y botones seguir/dejar de seguir.
- Solicitudes para cuentas privadas, listas de seguidores y seguidos, bloqueo, restricción y silencio.
- Edición de perfil, privacidad y preferencias persistidas.

### Explorar y búsqueda
- Buscar personas, publicaciones y etiquetas con debounce, historial y estados vacíos.
- Recomendaciones con criterios transparentes; no inventar resultados.

### Actividad y notificaciones
- Notificaciones persistentes de interacciones y mensajes, lectura individual/todas, preferencias y enlaces al contenido.
- Contadores sincronizados sin duplicados.

### Ajustes, seguridad y cuenta
- Privacidad, notificaciones, idioma, accesibilidad, contenido, sesiones y cierre de sesión.
- Auth Supabase robusta con sesión SSR/cookies, recuperación de contraseña y validación de email.
- Roles y permisos validados del lado servidor; RLS por tabla. No confiar en player_id o datos del navegador como identidad.
- No implementar 2FA simulado ni códigos generados en cliente.

## Sistema visual e iconografía
- Definir tokens para color, tipografía, radios, espaciado, elevación, tamaños de iconos y movimiento.
- Unificar iconos SVG en un componente `Icon` con nombres tipados, `viewBox=0 0 24 24`, `stroke=currentColor`, accesibilidad y variantes.
- Botones icon-only con `aria-label`, tooltip en escritorio y área táctil mínima de 44×44 px.
- Animaciones discretas, respetar `prefers-reduced-motion`.
- No mezclar emojis, caracteres sueltos y SVG en controles principales.

## Plan de ejecución
1. Auditoría de arquitectura, rutas, componentes, estados, dependencias, esquemas, RLS y riesgos.
2. Resolver primero fallos de autenticación, autorización y persistencia.
3. Establecer tokens visuales, biblioteca de iconos y navegación responsive.
4. Completar módulos por prioridad: feed, perfiles, historias, mensajes, explorar, actividad, Reels y ajustes.
5. Añadir pruebas unitarias/integración y pruebas E2E de flujos críticos.
6. Ejecutar lint/build/tests y revisar logs de despliegue.
7. Entregar informe por módulo: implementado, probado, pendiente y riesgos. Nunca desplegar a producción sin autorización.

## Criterios de aceptación
- Todos los controles hacen lo que anuncian y persisten donde corresponde.
- Un usuario no puede acceder a datos ajenos manipulando requests.
- RLS cubre lectura, inserción, actualización y borrado según rol/participación.
- La interfaz funciona a 320, 375, 390, 768 y escritorio sin overflow horizontal.
- Navegación, formularios y modales son utilizables con teclado y lector de pantalla.
- No hay errores de consola relevantes, tests pasan y build finaliza correctamente.
- No se destruyen datos ni se debilita la seguridad para hacer pasar una demo.

## Instrucción de trabajo
Lee este documento antes de cada lote de cambios. Implementa el siguiente bloque más pequeño que aporte valor, inspecciona el código real y sus dependencias, modifica archivos concretos, revisa el diff y ejecuta las comprobaciones disponibles. Si falta acceso a Supabase o una prueba real, documenta el bloqueo y no simules éxito.
