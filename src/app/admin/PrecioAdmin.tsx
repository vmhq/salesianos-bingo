"use client";

import { useState } from "react";

export default function PrecioAdmin({ precio }: { precio: number }) {
  const [valor, setValor] = useState(String(precio));
  const [actual, setActual] = useState(precio);
  const [msg, setMsg] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);

  const nuevo = Number(valor.replace(/\D/g, ""));
  const cambio = nuevo > 0 && nuevo !== actual;

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!cambio) return;
    if (!confirm(`¿Cambiar el precio de $${actual.toLocaleString("es-CL")} a $${nuevo.toLocaleString("es-CL")}?`)) return;
    setGuardando(true); setMsg(null);
    try {
      const r = await fetch("/api/admin/precio", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ precio: nuevo }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Error");
      setActual(d.precio);
      setMsg({ tipo: "exito", texto: `✅ Precio actualizado a $${d.precio.toLocaleString("es-CL")}` });
    } catch (err) {
      setMsg({ tipo: "error", texto: err instanceof Error ? err.message : "Error" });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="card" onSubmit={guardar}>
      <h2>💲 Precio de la entrada</h2>
      <p className="muted" style={{ marginBottom: 4 }}>
        Precio actual: <strong>${actual.toLocaleString("es-CL")}</strong> (1 cartón = 2 personas)
      </p>
      <label htmlFor="precio">Nuevo precio (CLP)</label>
      <div style={{ display: "flex", gap: 8 }}>
        <input id="precio" inputMode="numeric" value={valor} onChange={(e) => setValor(e.target.value)} />
        <button className="btn pequeno" disabled={!cambio || guardando}>{guardando ? "Guardando…" : "Guardar"}</button>
      </div>
      {msg && <div className={msg.tipo}>{msg.texto}</div>}
      <p className="muted" style={{ marginTop: 12, marginBottom: 0, fontSize: "0.85rem" }}>
        Aplica a las compras nuevas desde ahora. Los pagos ya iniciados se cobran con el precio que tenían.
      </p>
    </form>
  );
}
