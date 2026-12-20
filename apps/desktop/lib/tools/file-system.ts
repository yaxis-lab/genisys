function compact(value: string, max = 80) {
  return value.length > max ? `${value.slice(0, max - 3)}...` : value;
}

function basename(path: string) {
  const normalized = path.replace(/\\/g, "/").trim();
  return normalized.split("/").filter(Boolean).pop() || normalized;
}

function readTarget(path: string, offset?: number, limit?: number) {
  const name = basename(path);

  if (offset === undefined && limit === undefined) {
    return name;
  }

  const start = offset ?? 1;
  const end = limit === undefined ? start : start + limit - 1;

  return `${name} L${start === end ? start : `${start}-${end}`}`;
}

export interface SearchFilesOptions {
  glob?: string;
  query?: string;
  path?: string;
  limit?: number;
  case_sensitive?: boolean;
  include_hidden?: boolean;
}

function searchTarget(options: SearchFilesOptions) {
  if (options.query) {
    return `"${compact(options.query)}"`;
  }

  return compact(options.glob ?? "**/*");
}

export interface ReadFileOptions {
  path: string;
  offset?: number;
  limit?: number;
  max_bytes?: number;
}

export function summarizeReadFile(
  options: ReadFileOptions,
  status: string = "running",
): string {
  return `${status === "running" ? "Reading" : "Read"} ${readTarget(options.path, options.offset, options.limit)}`;
}

export interface WriteFileOptions {
  path: string;
  content: string;
  mode?: "overwrite" | "append";
}

export function summarizeWriteFile(
  options: WriteFileOptions,
  status: string = "running",
): string {
  return `${status === "running" ? "Editing" : "Edited"} ${basename(options.path)}`;
}

export interface PatchOptions {
  path: string;
  old_string: string;
  new_string: string;
  replace_all?: boolean;
}

export function summarizePatchFile(
  options: PatchOptions,
  status: string = "running",
): string {
  return `${status === "running" ? "Editing" : "Edited"} ${basename(options.path)}`;
}

export function summarizeSearchFiles(
  options: SearchFilesOptions,
  status: string = "running",
): string {
  return `${status === "running" ? "Searching" : "Searched"} ${searchTarget(options)}`;
}