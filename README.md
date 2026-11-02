# Bingo Salesianos 🎱

Venta de entradas (1 cartón = 2 personas) con Mercado Pago, QR por correo y escáner en la puerta.

- **/** formulario de compra · **/reenviar** reenvío del QR
- **/staff** escáner de la entrada (contraseña staff o admin)
- **/staff?tab=presencial** venta presencial en efectivo o POS: registra el pago, marca el ingreso, envía el QR si hay correo y muestra la caja del día (contraseña staff o admin)
- **/admin** (solo admin) panel, precio, conciliación y lista de respaldo CSV
- **/admin → Acciones → Cerrar todas las sesiones**: obliga a todos (staff y directiva) a volver a entrar
- **/admin → Alumnos, correos y QR**: corrección manual por RUT (autorizar/quitar correos, liberar QR retenidos, regenerar el QR, corregir nombre y curso)

Ver [PLAN.md](PLAN.md) para la arquitectura y las medidas contra fallos.

## Puesta en marcha

1. **Supabase**: aplicar en orden las migraciones de `supabase/migrations/` (0001 a 0009).
2. **Vercel**: variables de entorno según `.env.example`.
3. **Mercado Pago** → *Tus integraciones* → tu app → **Webhooks**:
   - URL: `https://bingosdb.vmhq.cl/api/webhooks/mercadopago` (obligatorio: es la única vía de avisos)
   - Eventos: **Pagos** y **Order (Mercado Pago)** (este último para el POS Point)
   - Copia la *clave secreta* en `MP_WEBHOOK_SECRET`.
4. **Resend**: verifica tu dominio y usa un remitente de ese dominio en `EMAIL_FROM`
   (sin dominio verificado, Resend solo envía a tu propio correo).
5. **Anti-bots (opcional)**: CAPTCHA en compra, reenvío de QR y login de admin/staff. Crea un widget en Cloudflare → Turnstile y define `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
   y `TURNSTILE_SECRET_KEY` en Vercel (requiere volver a desplegar). Sin ellas, queda solo el límite de compras por IP.

## Desarrollo

```bash
npm install
cp .env.example .env.local   # completar
npm run dev
npm test
```

## Día del evento ✅

- [ ] Hacer una compra de prueba real y escanearla.
- [ ] En `/admin`: **Conciliar con Mercado Pago** y revisar que “Correos sin enviar” esté en 0.
- [ ] Descargar la **lista CSV** de respaldo (por si falla internet).
- [ ] Poner `VENTAS_ABIERTAS=false` cuando cierre la venta.
- [ ] Cada puesto: abrir `/staff`, escribir el nombre del puesto y activar la cámara.
