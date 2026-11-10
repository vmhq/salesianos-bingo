/** true si el correo de la compra sigue autorizado para el RUT (el admin puede haberlo quitado después de pagar). */
export function correoVigente(email: string | null, autorizados: string[]): boolean {
  return !!email && autorizados.includes(email.toLowerCase());
}

/**
 * true si la compra es la primera pagada del RUT (ninguna otra se pagó antes o al mismo tiempo).
 * Solo esa muestra el QR en la página de retorno: en las siguientes, quien paga podría haber escrito
 * un correo autorizado que no es suyo, así que el QR (que cubre todas las entradas) va solo por correo.
 */
export function esPrimeraCompraPagada(
  compra: { id: string; pagado_at: string | null },
  pagadas: { id: string; pagado_at: string | null }[],
): boolean {
  if (!compra.pagado_at) return false;
  const propia = Date.parse(compra.pagado_at);
  return !pagadas.some((o) => o.id !== compra.id && !(o.pagado_at && Date.parse(o.pagado_at) > propia));
}
