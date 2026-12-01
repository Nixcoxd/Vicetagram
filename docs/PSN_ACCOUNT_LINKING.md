# Vinculación de PlayStation Network en Vicetagram

## Estado de esta entrega

- Se añadió un campo opcional de PSN Online ID al formulario de registro existente, sin rediseñar la pantalla.
- El identificador se normaliza a letras, números, guion y guion bajo, con un máximo de 16 caracteres.
- Durante el registro se guarda en Supabase Auth `user_metadata` como `psn_online_id` y `psn_link_status`.
- El estado inicial es `pending_verification`; nunca se presenta como cuenta verificada.
- No se solicita ni almacena contraseña, cookie, token NPSSO ni código de PlayStation.
- No se cambió el esquema de Supabase, RLS, la aplicación publicada ni Production.

## Límite de integración

El campo captura el identificador que declara el usuario, pero no consulta PSN ni demuestra su propiedad. La documentación pública de Sony describe cómo administrar aplicaciones autorizadas y revocar su acceso, pero no ofrece un flujo público general de OAuth para que cualquier aplicación de terceros verifique perfiles de consumidores. La integración real requiere autorización/acceso oficial de Sony o un mecanismo aprobado por Sony.

## Próxima etapa, condicionada a acceso autorizado

1. Confirmar con Sony el programa y los permisos disponibles para una aplicación comunitaria como Vicetagram.
2. Implementar el flujo de autorización en servidor, con `state`, PKCE si corresponde, validación de redirect URI y secretos solo en variables privadas.
3. Vincular el identificador de PSN a la cuenta autenticada de Vicetagram con restricciones únicas y RLS.
4. Verificar el vínculo en servidor y solo entonces mostrar la insignia de PlayStation verificada.
5. Permitir desvincular la cuenta y eliminar tokens asociados.

## Seguridad

`user_metadata` es editable por el usuario y por tanto el valor `psn_link_status` no debe utilizarse para autorizar acciones ni para otorgar una insignia verificada. La insignia debe depender exclusivamente de una prueba de vinculación validada por servidor y almacenada en campos protegidos.

## Publicación

Este cambio está aislado en `feature/psn-account-linking`. No se ha desplegado ni fusionado a `main` o Production.