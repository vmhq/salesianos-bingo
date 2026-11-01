import "server-only";

function req(nombre: string): string {
  const v = process.env[nombre];
  if (!v) throw new Error(`Falta la variable de entorno ${nombre}`);
  return v;
}

function num(nombre: string, def: number): number {
  const v = Number(process.env[nombre]);
  return Number.isFinite(v) && v > 0 ? v : def;
}

export const config = {
  get baseUrl(): string {
    const url =
      process.env.BASE_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
      "http://localhost:3000";
    return url.replace(/\/$/, "");
  },
  evento: {
    nombre: process.env.EVENTO_NOMBRE || "Bingo Salesianos",
    fecha: process.env.EVENTO_FECHA || "",
    lugar: process.env.EVENTO_LUGAR || "",
  },
  precio: num("PRECIO_ENTRADA", 1000),
  maxEntradas: num("MAX_ENTRADAS", 1700),
  maxPorCompra: num("MAX_POR_COMPRA", 10),
  reservaMin: num("RESERVA_MINUTOS", 30),
  ventasAbiertas: process.env.VENTAS_ABIERTAS !== "false",
  supabaseUrl: () => req("SUPABASE_URL"),
  supabaseSecret: () => req("SUPABASE_SECRET_KEY"),
  mpAccessToken: () => req("MP_ACCESS_TOKEN"),
  mpWebhookSecret: () => process.env.MP_WEBHOOK_SECRET || "",
  resendKey: () => req("RESEND_API_KEY"),
  emailFrom: () => process.env.EMAIL_FROM || "Bingo Salesianos <onboarding@resend.dev>",
  emailReplyTo: () => process.env.EMAIL_REPLY_TO || "",
  staffPassword: () => req("STAFF_PASSWORD"),
  adminPassword: () => req("ADMIN_PASSWORD"),
  sessionSecret: () => req("SESSION_SECRET"),
  cronSecret: () => process.env.CRON_SECRET || "",
};
