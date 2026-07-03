// Datos geográficos para los selectores de país y ciudad del perfil profesional.
// País se persiste como código ISO 3166-1 alfa-2. Las ciudades del Perú son las
// principales capitales departamentales + ciudades grandes; para otros países se
// usa entrada libre (una lista global sería demasiado pesada — ver TODO).

export type Country = {
  /** ISO 3166-1 alfa-2 */
  code: string;
  name: string;
  /** Bandera emoji */
  flag: string;
};

// LATAM completo + Estados Unidos + España. Perú primero (mercado principal).
export const COUNTRIES: Country[] = [
  { code: "PE", name: "Perú", flag: "🇵🇪" },
  { code: "AR", name: "Argentina", flag: "🇦🇷" },
  { code: "CL", name: "Chile", flag: "🇨🇱" },
  { code: "UY", name: "Uruguay", flag: "🇺🇾" },
  { code: "PY", name: "Paraguay", flag: "🇵🇾" },
  { code: "BO", name: "Bolivia", flag: "🇧🇴" },
  { code: "EC", name: "Ecuador", flag: "🇪🇨" },
  { code: "CO", name: "Colombia", flag: "🇨🇴" },
  { code: "VE", name: "Venezuela", flag: "🇻🇪" },
  { code: "BR", name: "Brasil", flag: "🇧🇷" },
  { code: "MX", name: "México", flag: "🇲🇽" },
  { code: "GT", name: "Guatemala", flag: "🇬🇹" },
  { code: "HN", name: "Honduras", flag: "🇭🇳" },
  { code: "SV", name: "El Salvador", flag: "🇸🇻" },
  { code: "NI", name: "Nicaragua", flag: "🇳🇮" },
  { code: "CR", name: "Costa Rica", flag: "🇨🇷" },
  { code: "PA", name: "Panamá", flag: "🇵🇦" },
  { code: "CU", name: "Cuba", flag: "🇨🇺" },
  { code: "DO", name: "República Dominicana", flag: "🇩🇴" },
  { code: "PR", name: "Puerto Rico", flag: "🇵🇷" },
  { code: "US", name: "Estados Unidos", flag: "🇺🇸" },
  { code: "ES", name: "España", flag: "🇪🇸" },
];

export function countryByCode(code: string): Country | undefined {
  return COUNTRIES.find((c) => c.code === code);
}

// Principales ciudades del Perú (capitales departamentales + ciudades grandes).
export const PERU_CITIES: string[] = [
  "Lima Metropolitana",
  "Arequipa",
  "Cusco",
  "Trujillo",
  "Chiclayo",
  "Piura",
  "Iquitos",
  "Huancayo",
  "Chimbote",
  "Tacna",
  "Pucallpa",
  "Cajamarca",
  "Sullana",
  "Ica",
  "Juliaca",
  "Huánuco",
  "Ayacucho",
  "Puno",
  "Tarapoto",
  "Tumbes",
  "Talara",
  "Huaraz",
  "Chincha",
  "Paita",
  "Huacho",
  "Cerro de Pasco",
  "Moquegua",
  "Abancay",
  "Moyobamba",
  "Puerto Maldonado",
  "Chachapoyas",
];
