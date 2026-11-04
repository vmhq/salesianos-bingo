/** "vicente@gmail.com" -> "v•••@gmail.com" (pista para que la familia reconozca su correo sin revelarlo). */
export function enmascararCorreo(email: string): string {
  const [usuario, dominio] = email.split("@");
  if (!usuario || !dominio) return "•••";
  return `${usuario[0]}•••@${dominio}`;
}

/** true si el correo de la compra sigue autorizado para el RUT (el admin puede haberlo quitado después de pagar). */
export function correoVigente(email: string | null, autorizados: string[]): boolean {
  return !!email && autorizados.includes(email.toLowerCase());
}
