export interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

export function getZonedDateParts(
  date: Date,
  timeZone: string,
): ZonedDateParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
  };
}

export function zonedDateKey(date: Date, timeZone: string): string {
  const parts = getZonedDateParts(date, timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(
    parts.day,
  ).padStart(2, "0")}`;
}

export function paymentSlotKey(
  date: Date,
  timeZone: string,
  intervalMinutes: number,
): string {
  const parts = getZonedDateParts(date, timeZone);
  const minuteOfDay = parts.hour * 60 + parts.minute;
  const slotStart = Math.floor(minuteOfDay / intervalMinutes) * intervalMinutes;
  const slotHour = Math.floor(slotStart / 60);
  const slotMinute = slotStart % 60;
  return `${zonedDateKey(date, timeZone)}T${String(slotHour).padStart(
    2,
    "0",
  )}:${String(slotMinute).padStart(2, "0")}`;
}

export function parseTime(value: string): number {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export function isWithinTimeWindow(
  date: Date,
  timeZone: string,
  startTime: string,
  endTime: string,
): boolean {
  const parts = getZonedDateParts(date, timeZone);
  const current = parts.hour * 60 + parts.minute;
  return current >= parseTime(startTime) && current <= parseTime(endTime);
}

export function isDailyReminderDue(
  date: Date,
  timeZone: string,
  scheduledTime: string,
): boolean {
  const parts = getZonedDateParts(date, timeZone);
  return parts.hour * 60 + parts.minute >= parseTime(scheduledTime);
}

export function isBeforeClosingReminderDue(
  date: Date,
  timeZone: string,
  closingTime: string,
  minutesBefore: number,
): boolean {
  const parts = getZonedDateParts(date, timeZone);
  const current = parts.hour * 60 + parts.minute;
  const closing = parseTime(closingTime);
  return current >= closing - minutesBefore && current <= closing;
}

export function isOrderingDate(
  date: Date,
  timeZone: string,
  mode: string,
): boolean {
  if (mode === "always") return true;
  const parts = getZonedDateParts(date, timeZone);
  const lastDay = new Date(Date.UTC(parts.year, parts.month, 0));
  while (lastDay.getUTCDay() === 0 || lastDay.getUTCDay() === 6) {
    lastDay.setUTCDate(lastDay.getUTCDate() - 1);
  }
  return parts.day === lastDay.getUTCDate();
}

export function parseDatabaseDate(value: string): Date {
  if (/Z$|[+-]\d\d:\d\d$/.test(value)) return new Date(value);
  return new Date(`${value.replace(" ", "T")}Z`);
}
