export function formatInterval(interval: string | null, count: number) {
  if (!interval) return "one-time";

  if (interval === "year" && count > 1) return `every ${count} years`;
  if (interval === "month" && count > 1) return `every ${count} months`;

  return interval === "year"
    ? "yearly"
    : interval === "month"
      ? "monthly"
      : interval;
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}
