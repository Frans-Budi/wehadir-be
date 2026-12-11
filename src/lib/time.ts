export const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

export const WORK_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidWorkTime(value: string): boolean {
  return WORK_TIME_PATTERN.test(value);
}

export function timeToMinutes(value: string): number {
  const [hour = "0", minute = "0"] = value.split(":");
  return Number(hour) * 60 + Number(minute);
}

export function minutesToTime(minutes: number): string {
  const normalized = ((Math.trunc(minutes) % 1440) + 1440) % 1440;
  const hour = String(Math.floor(normalized / 60)).padStart(2, "0");
  const minute = String(normalized % 60).padStart(2, "0");
  return `${hour}:${minute}`;
}

/** "09:00" → "09.00" */
export function formatMinutesLabel(minutes: number): string {
  return minutesToTime(minutes).replace(":", ".");
}

export function getJakartaDateString(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() + JAKARTA_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

export function jakartaDateToUtcMidnight(dateString: string): Date {
  return new Date(`${dateString}T00:00:00.000Z`);
}

export function getJakartaMinutesFromIso(isoDate: string | Date): number {
  const time = isoDate instanceof Date ? isoDate.getTime() : new Date(isoDate).getTime();
  const shifted = new Date(time + JAKARTA_OFFSET_MS);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
}

export function getJakartaNowMinutes(date: Date = new Date()): number {
  return getJakartaMinutesFromIso(date);
}
