/**
 * Tool
 */
export interface ToolProperty {
  type: "string" | "number" | "integer" | "boolean" | "array" | "object";
  description: string;
  format?: string;
  enum?: string[];
  default?: string | number | boolean;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  items?: { type: string };
}

export interface ToolParameters {
  type: "object";
  properties: Record<string, ToolProperty>;
  required: string[];
  additionalProperties?: boolean;
}

export interface ToolSchema {
  name: string;
  description: string;
  parameters: ToolParameters;
}

export interface ToolDefinition {
  icon: string;
  schema: ToolSchema;
}

export type ToolResult = {
  success: boolean;
  data: any;
  error: string | null;
};

/**
 * Agent
 */
