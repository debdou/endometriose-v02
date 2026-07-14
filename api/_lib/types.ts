// Shared types · minimal · only what /api/config returns.

export interface SiteConfig {
  priceCents: number;
  currency: 'eur';
  priceLabel: string;          // pre-formatted, e.g. "Free" or "€0"
  callLengthMin: number;
  callLengthLabel: string;
  calLink: string;             // e.g. "debora-dourado/discovery-call"
}
