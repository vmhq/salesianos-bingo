// Worker de Cloudflare: reutiliza el que genera OpenNext y le agrega el cron diario.
// @ts-ignore: .open-next/worker.js se genera al compilar (npm run deploy / npm run preview)
import { default as handler } from "./.open-next/worker.js";

type Env = { BASE_URL?: string; CRON_SECRET?: string };
type Contexto = { waitUntil(promesa: Promise<unknown>): void };

export default {
  fetch: handler.fetch,

  /** Cron Trigger de wrangler.jsonc: llama a la misma ruta protegida que usaba el cron de Vercel. */
  async scheduled(_evento: unknown, env: Env, ctx: Contexto) {
    const url = new URL("/api/cron/conciliar", env.BASE_URL || "https://localhost");
    const res = await handler.fetch(
      new Request(url, { headers: { authorization: `Bearer ${env.CRON_SECRET || ""}` } }),
      env,
      ctx,
    );
    const cuerpo = await res.text();
    if (!res.ok) throw new Error(`Cron conciliar ${res.status}: ${cuerpo.slice(0, 300)}`);
    console.log("Cron conciliar", cuerpo);
  },
};
