# Mis Quincenas

App personal de finanzas pensada para quien cobra por quincena: muestra cuánto tienes **libre para gastar**, qué pagos fijos te faltan, cómo vas con el presupuesto y cómo avanzan tu fondo de emergencia y tus deudas.

- Funciona en el navegador y se instala en la pantalla de inicio (iPhone y Android).
- Abre sin internet.
- Cuentas de usuario y base de datos con **Supabase**: tus datos se sincronizan entre celular y computador.
- Cada usuario solo puede ver sus propios datos (Row Level Security).

## Instalar en el celular
- **iPhone (Safari):** Compartir → *Agregar a inicio*.
- **Android (Chrome):** menú ⋮ → *Instalar app* o *Agregar a la pantalla principal*.

## Actualizar
Cambia los archivos, sube el número de `CACHE` en `sw.js` y haz push. GitHub Pages publica solo.

## Funciones
- Cuentas de usuario (correo y contraseña) y sincronización en vivo entre dispositivos.
- Quincenas del calendario o de pago a pago (15 y 30).
- Inicio con "Libre para gastar", pagos pendientes y presupuesto por categoría.
- Movimientos con categorías propias, descripción, edición, papelera y deshacer.
- Resumen con gráficas (por categoría, mes a mes, ritmo de la quincena) y metas/deudas.
- Cada apartado se divide en pestañas: Inicio (Pendientes, Presupuesto, Detalle), Resumen y Perfil.
- Configuración inicial guiada en 3 pasos.
- Varias metas de ahorro, cada una con su propia cuenta y fecha.
- Las deudas piden solo lo que falta y se quitan de los pendientes al terminar.
- “Me deben”: préstamos a otras personas, pagos parciales, fechas y recordatorio por WhatsApp.
- Cuadrar el saldo real con el de la app, y “¿Me alcanza?” para ver el efecto de una compra antes de hacerla.
- Reparto de ingresos extra: reserva para impuestos, plan (deuda o meta) y gustos.
- Búsqueda en todos los movimientos y descarga para Excel (CSV).
- Lector de facturas en el dispositivo (QR y texto), sin enviar la foto.
- Mensajes del banco: pegar el texto o recibirlo con `#anotar&mensaje=…` llena el formulario.
- Pagos con Apple Pay por medio de Atajos: `#anotar&valor=45900&comercio=Exito` llena el formulario.
- Modo avanzado (opcional, en Perfil): topes para declarar renta, facturas electrónicas (lee el ZIP o XML de la DIAN), patrimonio e informe anual en PDF y Excel. Son estimados.
- Eliminar la cuenta y todos los datos desde la app o la web.
- Perfil con foto, nombre, frase, color y tema; copias de seguridad; empezar de cero.

## Estructura
- `index.html`: la app completa.
- `marca.js`: identidad propia (tramas de papel de seguridad, íconos, sellos e ilustraciones), dibujada con código.
- `factura.js`: lector de facturas; usa `vendor/lector/`.
- `avanzado.js`: modo avanzado. Cada año hay que confirmar la UVT en la primera constante (`UVT`, `BORRADOR`); la de 2027 es la del borrador de la DIAN.
- `config.js`: conexión con Supabase (URL y clave pública).
- `sw.js`, `manifest.webmanifest`, íconos: instalación en el celular y uso sin internet.
- `vendor/`: librería de Supabase y fuentes, guardadas aquí para no depender de otros sitios.
- `privacidad.html`, `eliminar-cuenta.html`: páginas que pide Google Play.
- `supabase/migrations/`: estructura de la base de datos, en orden.

## Configurar la base de datos (proyecto nuevo)
1. Crea un proyecto gratis en [supabase.com](https://supabase.com).
2. En **SQL Editor**, ejecuta en orden los archivos de `supabase/migrations/`.
3. En **Authentication → URL Configuration**, pon como *Site URL* la dirección de GitHub Pages.
4. En **Project Settings → API**, copia la *Project URL* y la *anon public key* en `config.js`.
