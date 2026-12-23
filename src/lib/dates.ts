export function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftDate(key: string, days: number) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1, 12);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

export function previousDates(key: string, count = 10) {
  return Array.from({ length: count }, (_, index) => shiftDate(key, -(index + 1)));
}
