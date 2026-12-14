export const PLAN_MONTHS = { monthly: 1, quarterly: 3, "half-yearly": 6, yearly: 12 };

export function addMonths(date, months) {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d;
}

export const isExpired = member =>
  Boolean(member?.membershipEnd) && new Date(member.membershipEnd).setHours(23, 59, 59, 999) < Date.now();
