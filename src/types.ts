/**
 * Tool
 */
export interface ToolParameters {
  type: "object";
  properties: Record<
    string,
    {
      type: string;
      format?: string;
      description: string;
    }
  >;
  required: string[];
}

export interface ToolSchema {
  name: string;
  description: string;
  parameters: ToolParameters;
}

export type ToolResult = {
  success: boolean;
  data: any;
  error: string | null;
};

/**
 * Agent
 */
