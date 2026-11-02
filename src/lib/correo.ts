/** "vicente@gmail.com" -> "v•••@gmail.com" (pista para que la familia reconozca su correo sin revelarlo). */
export function enmascararCorreo(email: string): string {
  const [usuario, dominio] = email.split("@");
  if (!usuario || !dominio) return "•••";
  return `${usuario[0]}•••@${dominio}`;
}
