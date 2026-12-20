export type ScrapeFormat = "markdown" | "html" | "json";
export interface ScrapeOptions {
  url: string;
  format?: ScrapeFormat | undefined | null;
}

function compact(value: string, max = 80) {
  return value.length > max ? `${value.slice(0, max - 3)}...` : value;
}

function hostnameOf(value: string) {
  try {
    return new URL(value).hostname || value;
  } catch {
    return value;
  }
}

export function summarizeScrape(
  options: ScrapeOptions,
  status: string = "running",
): string {
  return `${status === "running" ? "Scraping" : "Scraped"} ${compact(hostnameOf(options.url))}`;
}