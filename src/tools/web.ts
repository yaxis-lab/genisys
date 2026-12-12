import { Firecrawl } from "firecrawl";
import { env } from "@/env";
import type { ToolResult, ToolSchema } from "@/types";

export const firecrawl = new Firecrawl({
  apiUrl: env.FIRECRAWL_API_URL,
});

export const schema: ToolSchema = {
  name: "scrape",
  description: "Scrape a webpage and return its content.",
  parameters: {
    type: "object",
    properties: {
      url: {
        type: "string",
        format: "uri",
        description: "Absolute URL of the page to scrape.",
      },
    },
    required: ["url"],
  },
};

export type ScrapeFormat = "markdown" | "html" | "json";
export interface ScrapeOptions {
  url: string;
  format?: ScrapeFormat | undefined | null;
}
export async function scrape(options: ScrapeOptions): Promise<ToolResult> {
  try {
    const result = await firecrawl.scrape(options.url, {
      fastMode: true,
      blockAds: true,
      formats: options.format ? [options.format] : ["markdown"],
    });

    if (result.markdown) {
      return {
        success: true,
        data: result.markdown,
        error: null,
      };
    }
  } catch (error) {
    return {
      success: false,
      data: null,
      error: "Something went wrong. Try again after sometime.",
    };
  }

  return {
    success: false,
    data: null,
    error: "The page returned no readable content.",
  };
}
