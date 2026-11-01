import type { Metadata } from "next";
import { rolActual } from "@/lib/sesion";
import Login from "../Login";
import Escaner from "./Escaner";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Escáner" };

export default async function StaffPage() {
  const rol = await rolActual();
  if (!rol) return <Login titulo="Acceso staff" />;
  return <Escaner />;
}
