"use client";

import { useState } from "react";

export default function Login({ titulo }: { titulo: string }) {
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(""); setEnviando(true);
    const f = new FormData(e.currentTarget);
    const res = await fetch("/api/staff/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: f.get("password") }),
    });
    if (res.ok) window.location.reload();
    else {
      setError((await res.json()).error || "Error");
      setEnviando(false);
    }
  }

  return (
    <main>
      <h1>{titulo} 🔐</h1>
      <form className="card" onSubmit={enviar}>
        <label htmlFor="password">Contraseña</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" />
        {error && <div className="error">{error}</div>}
        <button className="btn" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
      </form>
    </main>
  );
}
