/** 24 departamentos del Perú + la Provincia Constitucional del Callao, en orden alfabético. */
export const DEPARTAMENTOS_PERU: readonly string[] = [
  'Amazonas',
  'Áncash',
  'Apurímac',
  'Arequipa',
  'Ayacucho',
  'Cajamarca',
  'Callao',
  'Cusco',
  'Huancavelica',
  'Huánuco',
  'Ica',
  'Junín',
  'La Libertad',
  'Lambayeque',
  'Lima',
  'Loreto',
  'Madre de Dios',
  'Moquegua',
  'Pasco',
  'Piura',
  'Puno',
  'San Martín',
  'Tacna',
  'Tumbes',
  'Ucayali',
];

/** Compara sin importar tildes ni mayúsculas ("San Martin" == "san martín"). */
export function normalizeText(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}

/** Devuelve el nombre canónico de la lista si coincide, o el valor original si no. */
export function canonicalDepartamento(value: string | null | undefined): string {
  const key = normalizeText(value);
  return DEPARTAMENTOS_PERU.find((d) => normalizeText(d) === key) ?? (value ?? '').trim();
}
