import type { Metadata } from "next";
import Link from "next/link";
import { config } from "@/lib/config";
import { db, estadisticas, NOMBRE_MEDIO, type Compra } from "@/lib/db";
import { formatearRut } from "@/lib/rut";
import { rolActual } from "@/lib/sesion";
import Login from "../Login";
import AccionesAdmin from "./AccionesAdmin";
import GestionAlumno from "./GestionAlumno";
import PrecioAdmin from "./PrecioAdmin";
import VentaPresencial from "./VentaPresencial";
import { precios } from "@/lib/precio";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ tab?: string }> }): Promise<Metadata> {
  const { tab } = await searchParams;
  return { title: tab === "presencial" ? "Venta presencial" : "Panel" };
}

/** Medianoche de hoy en Chile (respeta horario de verano/invierno) */
function inicioDiaSantiago(): Date {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit", timeZoneName: "longOffset",
    }).formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  const offset = (partes.timeZoneName || "GMT-03:00").replace("GMT", "") || "+00:00";
  return new Date(`${partes.year}-${partes.month}-${partes.day}T00:00:00${offset}`);
}

type FilaCompra = Compra & { alumnos: { rut: string; nombre: string; curso: string } | null };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string; tab?: string; rut?: string }> }) {
  const rol = await rolActual();
  if (rol !== "admin") return <Login titulo="Panel de administración" />;

  const { q = "", tab, rut: rutFicha = "" } = await searchParams;
  const [s, precio] = await Promise.all([estadisticas(config.reservaMin), precios()]);
  const personasPermitidas = s.vendidas * 2 + s.presenciales;
  const encabezado = (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <h1>Panel · {config.evento.nombre}</h1>
        <div className="acciones">
          <Link className="btn sec pequeno" href="/staff">Ir al escáner</Link>
        </div>
      </div>
      <nav className="pestanas">
        <Link href="/admin" className={tab !== "presencial" ? "activa" : ""}>📊 Resumen</Link>
        <Link href="/admin?tab=presencial" className={tab === "presencial" ? "activa" : ""}>🧾 Venta presencial</Link>
      </nav>
    </>
  );

  if (tab === "presencial") {
    const inicioHoy = inicioDiaSantiago();
    const { data: ventasHoy } = await db()
      .from("compras")
      .select("*, alumnos(rut, nombre, curso)")
      .in("medio_pago", ["efectivo", "pos"])
      .gte("pagado_at", inicioHoy.toISOString())
      .order("pagado_at", { ascending: false })
      .limit(200);
    const hoy = s.hoy_por_medio;
    const ef = hoy.efectivo ?? { entradas: 0, monto: 0, ventas: 0 };
    const pos = hoy.pos ?? { entradas: 0, monto: 0, ventas: 0 };
    const mp = hoy.mercadopago ?? { entradas: 0, monto: 0, ventas: 0 };

    return (
      <main className="ancho">
        {encabezado}
        <div className="dos-columnas">
          <VentaPresencial precio={precio.presencial} />
          <div>
            <div className="card">
              <h2>💰 Caja de hoy</h2>
              <div className="stats">
                <div className="stat"><div className="v">${ef.monto.toLocaleString("es-CL")}</div><div className="l">💵 Efectivo · {ef.entradas} personas · {ef.ventas} ventas</div></div>
                <div className="stat"><div className="v">${pos.monto.toLocaleString("es-CL")}</div><div className="l">💳 POS · {pos.entradas} personas · {pos.ventas} ventas</div></div>
                <div className="stat"><div className="v">${mp.monto.toLocaleString("es-CL")}</div><div className="l">🌐 Online hoy · {mp.entradas} entradas con cartón</div></div>
              </div>
              <p className="muted" style={{ marginTop: 12, marginBottom: 0, fontSize: "0.85rem" }}>
                Entrada presencial: ${precio.presencial.toLocaleString("es-CL")} (1 persona, sin cartón). Usa el efectivo de esta tarjeta para cuadrar la caja al cierre.
              </p>
            </div>
            <div className="card">
              <h2>Ventas presenciales de hoy</h2>
              <div className="tabla">
                <table>
                  <thead><tr><th>Hora</th><th>Alumno</th><th>Personas</th><th>Monto</th><th>Medio</th><th>Registró</th></tr></thead>
                  <tbody>
                    {((ventasHoy || []) as FilaCompra[]).map((c) => (
                        <tr key={c.id}>
                          <td>{new Date(c.pagado_at!).toLocaleTimeString("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit" })}</td>
                          <td>{c.alumnos ? <>{c.alumnos.nombre}<br /><span className="muted">{formatearRut(c.alumnos.rut)} · {c.alumnos.curso}</span></> : <span className="muted">Sin alumno</span>}</td>
                          <td>{c.cantidad}</td>
                          <td>${c.monto.toLocaleString("es-CL")}</td>
                          <td><span className={`chip medio-${c.medio_pago}`}>{NOMBRE_MEDIO[c.medio_pago]}</span>{c.referencia && <><br /><span className="muted">#{c.referencia.split("__").pop()}</span></>}{c.mp_order_id && <><br /><span className="muted">auto ✅</span></>}</td>
                          <td className="muted">{c.registrado_por?.replace(/^admin:?/, "") || "—"}{c.comprador_email && <><br />📩 {c.email_enviado_at ? "✅" : "❌"}</>}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  let consulta = db()
    .from("compras")
    .select("*, alumnos(rut, nombre, curso)")
    .order("created_at", { ascending: false })
    .limit(100);
  const busqueda = q.trim();
  if (busqueda) {
    const limpio = busqueda.replace(/[^0-9kK]/g, "").toUpperCase();
    if (/^\d{6,9}[0-9K]?$/.test(limpio)) {
      // Para filtrar por RUT se necesita unión interna con alumnos
      consulta = db().from("compras").select("*, alumnos!inner(rut, nombre, curso)")
        .order("created_at", { ascending: false }).limit(100)
        .ilike("alumnos.rut", `${limpio.slice(0, -1)}%`);
    }
    else consulta = consulta.ilike("comprador_email", `%${busqueda.replace(/[%_,()]/g, "")}%`);
  }
  const { data: compras } = await consulta;

  const { count: loginFallidos } = await db()
    .from("intentos_login").select("id", { count: "exact", head: true })
    .gte("created_at", new Date(Date.now() - 24 * 3600_000).toISOString());

  const { data: retenidas } = await db()
    .from("compras").select("*, alumnos(rut, nombre, curso)")
    .eq("estado", "pagado").eq("qr_retenido", true)
    .order("pagado_at", { ascending: false }).limit(50);

  const { data: eventos } = await db()
    .from("eventos_pago").select("*")
    .in("resultado", ["firma_invalida", "firma_vencida", "monto_invalido", "sin_compra", "error"])
    .gte("recibido_at", new Date(Date.now() - 3 * 24 * 3600_000).toISOString())
    .order("recibido_at", { ascending: false }).limit(10);


  return (
    <main className="ancho">
      {encabezado}

      <div className="card">
        <div className="total" style={{ marginTop: 0 }}>
          <span>🌐 Entradas online (con cartón)</span>
          <strong>{s.vendidas.toLocaleString("es-CL")}</strong>
        </div>
        <div className="total" style={{ marginTop: 6 }}>
          <span>🏫 Entradas presenciales (solo ingreso)</span>
          <strong>{s.presenciales.toLocaleString("es-CL")}</strong>
        </div>
        <span className="muted">
          {personasPermitidas.toLocaleString("es-CL")} personas en total · {s.reservadas} online en proceso de pago · sin tope · ventas online{" "}
          {config.ventasAbiertas ? "abiertas" : "cerradas"}
        </span>
      </div>

      <PrecioAdmin online={precio.online} presencial={precio.presencial} />

      <div className="stats">
        <div className="stat"><div className="v">${s.recaudado.toLocaleString("es-CL")}</div><div className="l">Recaudado (bruto)</div></div>
        {(["mercadopago", "efectivo", "pos"] as const).map((m) => (
          <div className="stat" key={m}>
            <div className="v">${(s.por_medio[m]?.monto ?? 0).toLocaleString("es-CL")}</div>
            <div className="l">{NOMBRE_MEDIO[m]} · {s.por_medio[m]?.entradas ?? 0} {m === "mercadopago" ? "entradas con cartón" : "personas"}</div>
          </div>
        ))}
        <div className="stat"><div className="v">{s.alumnos}</div><div className="l">Alumnos con entradas</div></div>
        <div className="stat"><div className="v">{s.compras}</div><div className="l">Pagos aprobados</div></div>
        <div className="stat"><div className="v">{s.entregadas}</div><div className="l">Cartones entregados</div></div>
        <div className="stat"><div className="v">{s.ingresados} / {personasPermitidas}</div><div className="l">Personas ingresadas</div></div>
        <div className="stat"><div className="v">{s.pendientes}</div><div className="l">Compras pendientes</div></div>
        <div className="stat"><div className="v">{s.correos_fallidos}</div><div className="l">Correos sin enviar</div></div>
        <div className="stat"><div className="v">{s.retenidas ?? 0}</div><div className="l">🔒 QR retenidos</div></div>
        <div className="stat"><div className="v">{loginFallidos ?? 0}</div><div className="l">🔑 Logins fallidos (24 h)</div></div>
      </div>

      <AccionesAdmin />

      {retenidas && retenidas.length > 0 && (
        <div className="card">
          <h2>🔒 QR retenidos por revisar</h2>
          <p className="muted" style={{ marginTop: 0, fontSize: "0.85rem" }}>
            Pagos con un correo que no está autorizado para ese RUT. Abre cada uno para autorizarlo o reembolsarlo en Mercado Pago.
          </p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {(retenidas as FilaCompra[]).map((c) => c.alumnos && (
              <li key={c.id} style={{ marginBottom: 4 }}>
                <Link href={`/admin?rut=${encodeURIComponent(c.alumnos.rut)}#alumno`}>
                  {c.alumnos.nombre} ({formatearRut(c.alumnos.rut)})
                </Link>{" "}
                · pagó {c.comprador_nombre} &lt;{c.comprador_email}&gt; · {c.cantidad} entrada(s)
              </li>
            ))}
          </ul>
        </div>
      )}

      <GestionAlumno key={rutFicha} rutInicial={rutFicha} />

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
              <tr><th>Fecha</th><th>Alumno</th><th>Comprador</th><th>Cant.</th><th>Monto</th><th>Medio / tipo</th><th>Estado</th><th>Correo</th></tr>
            </thead>
            <tbody>
              {((compras || []) as FilaCompra[]).map((c) => (
                <tr key={c.id}>
                  <td>{new Date(c.created_at).toLocaleString("es-CL", { timeZone: "America/Santiago", dateStyle: "short", timeStyle: "short" })}</td>
                  <td>{c.alumnos ? <>{c.alumnos.nombre}<br /><span className="muted">{formatearRut(c.alumnos.rut)} · {c.alumnos.curso}</span></> : <span className="muted">Sin alumno</span>}</td>
                  <td>{c.comprador_nombre}<br /><span className="muted">{c.comprador_email}</span></td>
                  <td>{c.cantidad}</td>
                  <td>${c.monto.toLocaleString("es-CL")}</td>
                  <td><span className={`chip medio-${c.medio_pago}`}>{NOMBRE_MEDIO[c.medio_pago]}</span><br /><span className="muted">{c.tipo_entrada === "ingreso" ? "solo ingreso" : "con cartón"}</span></td>
                  <td><span className={`chip ${c.estado}`}>{c.estado}</span>{c.qr_retenido && c.estado === "pagado" && c.alumnos && <><br /><Link className="chip pendiente" href={`/admin?rut=${encodeURIComponent(c.alumnos.rut)}#alumno`}>🔒 QR retenido</Link></>}{c.mp_payment_id && <><br /><span className="muted">MP {c.mp_payment_id}</span></>}</td>
                  <td>{c.estado !== "pagado" || !c.comprador_email ? "—" : c.email_enviado_at ? "✅" : <span title={c.email_error || ""}>❌</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
