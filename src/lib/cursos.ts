/**
 * Cursos válidos de Salesianos Alameda. El curso se elige de esta lista (no se escribe a mano)
 * para que los datos queden uniformes.
 * - 7° y 8° Básico: A–D (se agrupan en HC, pero su nombre no lleva "HC").
 * - 1° a 4° Medio HC: A–D.
 * - 1° a 4° Medio TP: A–E.
 */
const letras = (hasta: string) => "ABCDE".slice(0, "ABCDE".indexOf(hasta) + 1).split("");
const MEDIOS = ["1°", "2°", "3°", "4°"];

export type GrupoCursos = { grupo: string; cursos: string[] };

export const GRUPOS_CURSOS: GrupoCursos[] = [
  {
    grupo: "Humanista-Científico (HC)",
    cursos: [
      ...["7°", "8°"].flatMap((n) => letras("D").map((l) => `${n} Básico ${l}`)),
      ...MEDIOS.flatMap((n) => letras("D").map((l) => `${n} Medio HC ${l}`)),
    ],
  },
  {
    grupo: "Técnico-Profesional (TP)",
    cursos: MEDIOS.flatMap((n) => letras("E").map((l) => `${n} Medio TP ${l}`)),
  },
];

export const CURSOS: string[] = GRUPOS_CURSOS.flatMap((g) => g.cursos);
const SET = new Set(CURSOS);

export function esCursoValido(curso: string): boolean {
  return SET.has(curso);
}
