// GET /api/config · public site config (price, length, Cal.com link).
// Read by the frontend so price labels and the Cal embed update without redeploys.

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { env } from './_lib/env.js';
import type { SiteConfig } from './_lib/types.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cfg: SiteConfig = {
    priceCents: env.DISCOVERY_CALL_PRICE_EUR * 100,
    currency: 'eur',
    priceLabel: `€${env.DISCOVERY_CALL_PRICE_EUR}`,
    callLengthMin: env.DISCOVERY_CALL_LENGTH_MIN,
    callLengthLabel: `${env.DISCOVERY_CALL_LENGTH_MIN} minutes`,
    calLink: env.CAL_LINK,
  };

  res.setHeader('Cache-Control', 'public, max-age=60');
  return res.status(200).json(cfg);
}
