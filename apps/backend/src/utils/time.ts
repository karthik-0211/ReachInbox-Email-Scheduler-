// apps/backend/src/utils/time.ts

/**
 * Returns UTC Hour window string: YYYY-MM-DDTHH
 * Example: "2026-09-04T14"
 */
export const getUtcHourWindow = (date = new Date()): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  const hour = String(date.getUTCHours()).padStart(2, '0');
  return `${year}-${month}-${day}T${hour}`;
};

/**
 * Returns milliseconds until the start of the next UTC hour
 */
export const getMillisUntilNextHour = (date = new Date()): number => {
  const nextHour = new Date(date);
  nextHour.setUTCHours(nextHour.getUTCHours() + 1, 0, 0, 0);
  return Math.max(nextHour.getTime() - date.getTime(), 1000);
};

/**
 * Returns Date object for next available hour start
 */
export const getNextHourStartDate = (date = new Date()): Date => {
  const nextHour = new Date(date);
  nextHour.setUTCHours(nextHour.getUTCHours() + 1, 0, 0, 0);
  return nextHour;
};

/**
 * Safe delay calculation (guarantees non-negative integer delay in milliseconds)
 */
export const calculateBullDelay = (targetDate: Date, now = new Date()): number => {
  const diff = targetDate.getTime() - now.getTime();
  return diff > 0 ? diff : 0;
};
