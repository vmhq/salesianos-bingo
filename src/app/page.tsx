import Link from "next/link";
import { config } from "@/lib/config";
import { estadisticas } from "@/lib/db";
import Formulario from "./Formulario";

export const dynamic = "force-dynamic";

export default async function Inicio() {
  let disponibles = config.maxEntradas;
  try {
    const s = await estadisticas(config.reservaMin);
    disponibles = Math.max(0, config.maxEntradas - s.vendidas - s.reservadas);
  } catch (e) {
    console.error("estadisticas", e);
  }
  const ev = config.evento;
  const abierto = config.ventasAbiertas && disponibles > 0;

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
          <strong>${config.precio.toLocaleString("es-CL")}</strong>.
        </p>
        <p className="muted" style={{ marginBottom: 0 }}>
          Al pagar recibirás un <strong>código QR por correo</strong>. Es el mismo QR para todas las entradas del alumno:
          muéstralo en la entrada para retirar tus cartones.
        </p>
      </div>

      {abierto ? (
        <Formulario precio={config.precio} maxPorCompra={config.maxPorCompra} disponibles={disponibles} />
      ) : (
        <div className="card aviso">
          {config.ventasAbiertas ? "¡Entradas agotadas! 🎉 Gracias por tu apoyo." : "La venta de entradas está cerrada."}
        </div>
      )}

      <footer>
        ¿Ya compraste y no te llegó el QR? <Link href="/reenviar">Reenviar mi QR</Link>
      </footer>
    </main>
  );
}
