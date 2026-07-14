// Minimal env loader · only what the public site config endpoint needs.
// All real funnel configuration (Stripe, calendar, emails) lives inside Cal.com.

const str = (k: string, fallback = ''): string => process.env[k] ?? fallback;
const int = (k: string, fallback: number): number => {
  const v = process.env[k];
  if (!v) return fallback;
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : fallback;
};

export const env = {
  SITE_URL: str('SITE_URL', 'https://endometriosisresetmethod.com'),
  SITE_NAME: str('SITE_NAME', 'Endometriosis Reset Method'),

  // Cal.com link · "{username}/{event-type-slug}".
  // Débora's live discovery-call event sits at cal.com/debora-dourado/discovery-call.
  // The site default below makes the embed work even when CAL_LINK is unset in Vercel.
  CAL_LINK: str('CAL_LINK', 'debora-dourado/discovery-call'),

  // Display-only · what the site shows as the price label and call length.
  // The discovery call is free; keep aligned with whatever is configured in Cal.com.
  DISCOVERY_CALL_PRICE_EUR: int('DISCOVERY_CALL_PRICE_EUR', 0),
  DISCOVERY_CALL_LENGTH_MIN: int('DISCOVERY_CALL_LENGTH_MIN', 15),
} as const;
