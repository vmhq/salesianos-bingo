import { rolActual } from "@/lib/sesion";
import Login from "../Login";
import Escaner from "./Escaner";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const rol = await rolActual();
  if (!rol) return <Login titulo="Acceso staff" />;
  return <Escaner />;
}
