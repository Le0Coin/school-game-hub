// Independently curated finite answer sets.
// School hub uses large open banks so every dive prompt has hundreds of answers + rarity tiers.
import { SCHOOL_OPEN_BANK } from './school-open-bank.mjs';
export const BANK_VERSION = '2026-12-03.school-open-v2';

function question(id, text, entries, expected, source) {
  // Spread rarities across the full list (common → obscure), including Too Clever.
  const tiers = ['plankton', 'tooclever', 'schooler', 'rare', 'deepcut', 'krillion'];
  const answers = entries.split(';').map((entry, i, all) => {
    const [answer, ...aliases] = entry.split('|');
    const t = all.length <= 1 ? 5 : Math.round((i * (tiers.length - 1)) / (all.length - 1));
    return { answer, aliases, tier: tiers[t] };
  });
  return { id, text, answers, expected, source: source || 'https://en.wikipedia.org', checked: '2026-12-03' };
}

export const BANK = SCHOOL_OPEN_BANK.map(row => question(...row));
