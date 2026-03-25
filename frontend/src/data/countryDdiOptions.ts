/**
 * DDI + ISO2 (bandeira) + blocos do número nacional (sem código do país).
 */
export type CountryDdiOption = {
  value: string;
  label: string;
  iso2: string;
  /** Tamanhos dos grupos ao exibir/mascarar, ex. [2,3,4] para ZA */
  groups: number[];
};

const o = (value: string, label: string, iso2: string, groups: number[]): CountryDdiOption => ({
  value,
  label,
  iso2,
  groups,
});

export const COUNTRY_DDI_OPTIONS: CountryDdiOption[] = [
  o('+1', '+1 — EUA / Canadá', 'US', [3, 3, 4]),
  o('+55', '+55 — Brasil', 'BR', [2, 5, 4]),
  o('+351', '+351 — Portugal', 'PT', [3, 3, 3]),
  o('+54', '+54 — Argentina', 'AR', [2, 4, 4]),
  o('+598', '+598 — Uruguai', 'UY', [2, 3, 4]),
  o('+595', '+595 — Paraguai', 'PY', [3, 3, 3]),
  o('+591', '+591 — Bolívia', 'BO', [3, 3, 4]),
  o('+593', '+593 — Equador', 'EC', [2, 3, 4]),
  o('+57', '+57 — Colômbia', 'CO', [3, 3, 4]),
  o('+58', '+58 — Venezuela', 'VE', [3, 3, 4]),
  o('+51', '+51 — Peru', 'PE', [2, 3, 4]),
  o('+56', '+56 — Chile', 'CL', [1, 4, 4]),
  o('+52', '+52 — México', 'MX', [2, 4, 4]),
  o('+506', '+506 — Costa Rica', 'CR', [4, 4]),
  o('+507', '+507 — Panamá', 'PA', [3, 4]),
  o('+502', '+502 — Guatemala', 'GT', [4, 4]),
  o('+504', '+504 — Honduras', 'HN', [4, 4]),
  o('+505', '+505 — Nicarágua', 'NI', [4, 4]),
  o('+503', '+503 — El Salvador', 'SV', [4, 4]),
  o('+592', '+592 — Guiana', 'GY', [3, 4]),
  o('+597', '+597 — Suriname', 'SR', [3, 4]),
  o('+594', '+594 — Guiana Francesa', 'GF', [3, 2, 2, 2]),
  o('+44', '+44 — Reino Unido', 'GB', [4, 3, 4]),
  o('+49', '+49 — Alemanha', 'DE', [3, 3, 4, 4]),
  o('+33', '+33 — França', 'FR', [2, 2, 2, 2, 2]),
  o('+39', '+39 — Itália', 'IT', [3, 3, 4]),
  o('+34', '+34 — Espanha', 'ES', [3, 3, 3]),
  o('+31', '+31 — Países Baixos', 'NL', [1, 4, 4]),
  o('+32', '+32 — Bélgica', 'BE', [3, 2, 2, 2]),
  o('+41', '+41 — Suíça', 'CH', [2, 3, 2, 2]),
  o('+43', '+43 — Áustria', 'AT', [3, 4, 4]),
  o('+46', '+46 — Suécia', 'SE', [2, 3, 2, 2]),
  o('+47', '+47 — Noruega', 'NO', [3, 2, 3]),
  o('+45', '+45 — Dinamarca', 'DK', [2, 2, 2, 2]),
  o('+358', '+358 — Finlândia', 'FI', [2, 3, 4]),
  o('+353', '+353 — Irlanda', 'IE', [2, 3, 4]),
  o('+48', '+48 — Polônia', 'PL', [3, 3, 3]),
  o('+420', '+420 — República Tcheca', 'CZ', [3, 3, 3]),
  o('+36', '+36 — Hungria', 'HU', [2, 3, 4]),
  o('+40', '+40 — Romênia', 'RO', [3, 3, 4]),
  o('+30', '+30 — Grécia', 'GR', [3, 3, 4]),
  o('+7', '+7 — Rússia / Cazaquistão', 'RU', [3, 3, 2, 2]),
  o('+380', '+380 — Ucrânia', 'UA', [2, 3, 2, 3]),
  o('+81', '+81 — Japão', 'JP', [2, 4, 4]),
  o('+82', '+82 — Coreia do Sul', 'KR', [2, 4, 4]),
  o('+86', '+86 — China', 'CN', [3, 4, 4]),
  o('+852', '+852 — Hong Kong', 'HK', [4, 4]),
  o('+886', '+886 — Taiwan', 'TW', [2, 4, 4]),
  o('+91', '+91 — Índia', 'IN', [5, 5]),
  o('+92', '+92 — Paquistão', 'PK', [3, 3, 4]),
  o('+880', '+880 — Bangladesh', 'BD', [4, 3, 4]),
  o('+65', '+65 — Singapura', 'SG', [4, 4]),
  o('+60', '+60 — Malásia', 'MY', [2, 3, 4]),
  o('+62', '+62 — Indonésia', 'ID', [3, 4, 4]),
  o('+63', '+63 — Filipinas', 'PH', [3, 3, 4]),
  o('+66', '+66 — Tailândia', 'TH', [2, 3, 4]),
  o('+84', '+84 — Vietnã', 'VN', [3, 3, 4]),
  o('+61', '+61 — Austrália', 'AU', [3, 3, 3]),
  o('+64', '+64 — Nova Zelândia', 'NZ', [2, 3, 4]),
  o('+27', '+27 — África do Sul', 'ZA', [2, 3, 4]),
  o('+20', '+20 — Egito', 'EG', [2, 4, 4]),
  o('+212', '+212 — Marrocos', 'MA', [3, 2, 2, 2]),
  o('+234', '+234 — Nigéria', 'NG', [3, 3, 4]),
  o('+254', '+254 — Quênia', 'KE', [3, 3, 3]),
  o('+244', '+244 — Angola', 'AO', [3, 3, 3]),
  o('+258', '+258 — Moçambique', 'MZ', [2, 3, 3]),
  o('+971', '+971 — Emirados Árabes', 'AE', [2, 3, 4]),
  o('+966', '+966 — Arábia Saudita', 'SA', [2, 3, 4]),
  o('+972', '+972 — Israel', 'IL', [2, 3, 4]),
  o('+90', '+90 — Turquia', 'TR', [3, 3, 2, 2]),
  o('+98', '+98 — Irã', 'IR', [3, 3, 4]),
];

function dedupeAndSort(options: CountryDdiOption[]): CountryDdiOption[] {
  const seen = new Set<string>();
  const out: CountryDdiOption[] = [];
  for (const row of options) {
    if (seen.has(row.value)) continue;
    seen.add(row.value);
    out.push(row);
  }
  return out.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

export const COUNTRY_DDI_OPTIONS_SORTED = dedupeAndSort(COUNTRY_DDI_OPTIONS);

export function getCountryDdiOption(ddi: string | undefined): CountryDdiOption | undefined {
  const v = String(ddi || '').trim();
  return COUNTRY_DDI_OPTIONS_SORTED.find((x) => x.value === v);
}

const CC_DIGITS_SORTED = [...new Set(COUNTRY_DDI_OPTIONS_SORTED.map((o) => o.value.replace(/^\+/, '')))].sort(
  (a, b) => b.length - a.length,
);

export function splitStoredPhoneToDdiAndNumber(
  stored: string,
  defaultDdi = '+55',
): { ddi: string; number: string } {
  const digits = String(stored ?? '').replace(/\D/g, '');
  if (!digits) return { ddi: defaultDdi, number: '' };
  for (const cc of CC_DIGITS_SORTED) {
    if (digits.startsWith(cc) && digits.length > cc.length) {
      return { ddi: `+${cc}`, number: digits.slice(cc.length) };
    }
  }
  return { ddi: defaultDdi, number: digits };
}
