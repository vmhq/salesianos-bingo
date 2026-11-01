import Link from "next/link";
import { config } from "@/lib/config";
import { db, estadisticas, type Compra } from "@/lib/db";
import { formatearRut } from "@/lib/rut";
import { rolActual } from "@/lib/sesion";
import Login from "../Login";
import AccionesAdmin from "./AccionesAdmin";
import PrecioAdmin from "./PrecioAdmin";
import { precioActual } from "@/lib/precio";

export const dynamic = "force-dynamic";

type FilaCompra = Compra & { alumnos: { rut: string; nombre: string; curso: string } | null };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const rol = await rolActual();
  if (rol !== "admin") return <Login titulo="Panel de administración" />;

  const { q = "" } = await searchParams;
  const [s, precio] = await Promise.all([estadisticas(config.reservaMin), precioActual()]);

  let consulta = db()
    .from("compras")
    .select("*, alumnos!inner(rut, nombre, curso)")
    .order("created_at", { ascending: false })
    .limit(100);
  const busqueda = q.trim();
  if (busqueda) {
    const limpio = busqueda.replace(/[^0-9kK]/g, "").toUpperCase();
    if (/^\d{6,9}[0-9K]?$/.test(limpio)) consulta = consulta.ilike("alumnos.rut", `${limpio.slice(0, -1)}%`);
    else consulta = consulta.ilike("comprador_email", `%${busqueda.replace(/[%_,()]/g, "")}%`);
  }
  const { data: compras } = await consulta;

  const { data: eventos } = await db()
    .from("eventos_pago").select("*")
    .in("resultado", ["firma_invalida", "monto_invalido", "sin_compra", "error"])
    .gte("recibido_at", new Date(Date.now() - 3 * 24 * 3600_000).toISOString())
    .order("recibido_at", { ascending: false }).limit(10);


  return (
    <main className="ancho">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <h1>Panel · {config.evento.nombre}</h1>
        <div className="acciones">
          <Link className="btn sec pequeno" href="/staff">Ir al escáner</Link>
        </div>
      </div>

      <div className="card">
        <div className="total" style={{ marginTop: 0 }}>
          <span>Entradas vendidas</span>
          <strong>{s.vendidas.toLocaleString("es-CL")}</strong>
        </div>
        <span className="muted">
          {(s.vendidas * 2).toLocaleString("es-CL")} personas · {s.reservadas} en proceso de pago · sin tope · ventas{" "}
          {config.ventasAbiertas ? "abiertas" : "cerradas"}
        </span>
      </div>

      <PrecioAdmin precio={precio} />

      <div className="stats">
        <div className="stat"><div className="v">${s.recaudado.toLocaleString("es-CL")}</div><div className="l">Recaudado (bruto)</div></div>
        <div className="stat"><div className="v">{s.alumnos}</div><div className="l">Alumnos con entradas</div></div>
        <div className="stat"><div className="v">{s.compras}</div><div className="l">Pagos aprobados</div></div>
        <div className="stat"><div className="v">{s.entregadas}</div><div className="l">Cartones entregados</div></div>
        <div className="stat"><div className="v">{s.pendientes}</div><div className="l">Compras pendientes</div></div>
        <div className="stat"><div className="v">{s.correos_fallidos}</div><div className="l">Correos sin enviar</div></div>
      </div>

      <AccionesAdmin />

      {eventos && eventos.length > 0 && (
        <div className="card">
          <h2>⚠️ Alertas de pagos</h2>
          <div className="tabla">
            <table>
              <thead><tr><th>Fecha</th><th>Origen</th><th>Pago MP</th><th>Resultado</th></tr></thead>
              <tbody>
                {eventos.map((e) => (
                  <tr key={e.id}>
                    <td>{new Date(e.recibido_at).toLocaleString("es-CL", { timeZone: "America/Santiago" })}</td>
                    <td>{e.origen}</td><td>{e.payment_id}</td><td>{e.resultado}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card">
        <h2>Compras recientes</h2>
        <form style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input name="q" defaultValue={q} placeholder="Buscar por RUT o correo" />
          <button className="btn pequeno">Buscar</button>
        </form>
        <div className="tabla">
          <table>
            <thead>
              <tr><th>Fecha</th><th>Alumno</th><th>Comprador</th><th>Cant.</th><th>Monto</th><th>Estado</th><th>Correo</th></tr>
            </thead>
            <tbody>
              {((compras || []) as FilaCompra[]).map((c) => (
                <tr key={c.id}>
                  <td>{new Date(c.created_at).toLocaleString("es-CL", { timeZone: "America/Santiago", dateStyle: "short", timeStyle: "short" })}</td>
                  <td>{c.alumnos?.nombre}<br /><span className="muted">{c.alumnos && formatearRut(c.alumnos.rut)} · {c.alumnos?.curso}</span></td>
                  <td>{c.comprador_nombre}<br /><span className="muted">{c.comprador_email}</span></td>
                  <td>{c.cantidad}</td>
                  <td>${c.monto.toLocaleString("es-CL")}</td>
                  <td><span className={`chip ${c.estado}`}>{c.estado}</span>{c.mp_payment_id && <><br /><span className="muted">MP {c.mp_payment_id}</span></>}</td>
                  <td>{c.estado !== "pagado" ? "—" : c.email_enviado_at ? "✅" : <span title={c.email_error || ""}>❌</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
