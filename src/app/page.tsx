import type { Metadata } from "next";
import Link from "next/link";
import { config } from "@/lib/config";
import { precioActual } from "@/lib/precio";
import Formulario from "./Formulario";

export const dynamic = "force-dynamic";
// En la página raíz la plantilla del layout no se aplica, por eso el título va completo
export const metadata: Metadata = { title: { absolute: `Compra - ${process.env.EVENTO_NOMBRE || "Bingo Salesianos"}` } };

export default async function Inicio() {
  let precio = config.precio;
  try {
    precio = await precioActual();
  } catch (e) {
    console.error("precio", e);
  }
  const ev = config.evento;
  const abierto = config.ventasAbiertas;

  return (
    <main>
      <h1>{ev.nombre} 🎱</h1>
      <p className="muted">
        {ev.fecha && <>📅 {ev.fecha} · </>}
        {ev.lugar && <>📍 {ev.lugar}</>}
      </p>

      <div className="card">
        <p>
          Cada entrada incluye <strong>1 cartón para 2 personas</strong> y cuesta{" "}
          <strong>${precio.toLocaleString("es-CL")}</strong>.
        </p>
        <p className="muted" style={{ marginBottom: 0 }}>
          Al pagar recibirás un <strong>código QR por correo</strong>. Es el mismo QR para todas las entradas del alumno:
          muéstralo en la entrada para retirar tus cartones.
        </p>
      </div>

      {abierto ? (
        <Formulario precio={precio} maxPorCompra={config.maxPorCompra} />
      ) : (
        <div className="card aviso">
          La venta de entradas está cerrada.
        </div>
      )}

      <footer>
        ¿Ya compraste y no te llegó el QR? <Link href="/reenviar">Reenviar mi QR</Link>
      </footer>
    </main>
  );
}
