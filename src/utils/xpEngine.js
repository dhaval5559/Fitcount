// XP and level progression. XP represents recorded participation only, never
// physical fitness or health. Rewards are identified by unique IDs so no
// achievement can ever award XP twice.

import { getLevelTitle, xpRequiredForLevel, XP_REWARDS } from '../data/medals.js';

export { getLevelTitle, xpRequiredForLevel, XP_REWARDS };

export function getLevelInfo(totalXp) {
  const xp = Math.max(0, Number(totalXp) || 0);
  let level = 1;
  while (level < 200 && xp >= xpRequiredForLevel(level + 1)) level += 1;
  const levelStart = xpRequiredForLevel(level);
  const nextLevelXp = xpRequiredForLevel(level + 1);
  const xpInLevel = xp - levelStart;
  const xpNeeded = nextLevelXp - levelStart;
  return {
    level,
    title: getLevelTitle(level),
    totalXp: xp,
    levelStart,
    nextLevelXp,
    xpInLevel,
    xpNeeded,
    remaining: nextLevelXp - xp,
    percent: Math.min(100, Math.round((xpInLevel / xpNeeded) * 100)),
  };
}

export function createXpEntry(id, type, amount, date) {
  if (!id || !Number.isFinite(amount) || amount <= 0) return null;
  return {
    id: String(id),
    type,
    amount: Math.round(amount),
    date: String(date || ''),
  };
}

export function sumXp(entries) {
  if (!Array.isArray(entries)) return 0;
  return entries.reduce((total, entry) => total + (Number(entry?.amount) || 0), 0);
}

export function getXpInMonth(entries, year, month) {
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  return sumXp((entries || []).filter((entry) => String(entry?.date || '').startsWith(prefix)));
}
