export interface ModelRecord {
  id: string;
  name: string;
  modelId: string;
  organization: string | null;
  active: boolean | null;
}

export interface PageInfo {
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}
