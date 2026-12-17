import { createReadStream } from "node:fs";
import {
  appendFile,
  mkdir,
  open,
  readdir,
  readFile as read,
  realpath,
  stat,
  writeFile as write,
} from "node:fs/promises";
import {
  basename,
  dirname,
  extname,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { createInterface } from "node:readline";
import type { ToolResult, ToolSchema } from "@/types";
import { clamp } from "@/utils/extras";
import { isOfficeExtension, officeText } from "../utils/office";
import { sessionCwd, type ToolContext } from "./session";

const DEFAULT_BYTES = 16 * 1024;
const MIN_BYTES = 256;
const MAX_BYTES = 256 * 1024;
const DEFAULT_LINES = 400;
const MAX_LINES = 2000;
const MAX_FILE_BYTES = 1024 * 1024;
const DEFAULT_RESULTS = 50;
const MAX_RESULTS = 200;
const MAX_SCAN_FILES = 5000;
const MAX_MATCH_TEXT = 300;
const DEFAULT_SAMPLE_SIZE = 16 * 1024;

const SYSTEM_ROOTS = [
  "/etc",
  "/usr",
  "/bin",
  "/sbin",
  "/System",
  "/Library",
  "/private",
  "/var",
  "/dev",
  "/proc",
  "/boot",
  "/Applications",
  "/Volumes",
  "/cores",
  "/opt/homebrew",
];

const SECRET_FILES = [
  /^\.env(\..*)?$/i,
  /^\.npmrc$/i,
  /^\.netrc$/i,
  /^\.git-credentials$/i,
  /^\.pgpass$/i,
  /^\.htpasswd$/i,
  /^id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/i,
  /\.(pem|key|p12|pfx|jks|keystore|asc|gpg|crt)$/i,
  /^credentials(\.json)?$/i,
  /^secrets?(\.json|\.ya?ml|\.txt)?$/i,
];

const READ_DENY_DIRS = new Set([
  ".runtime",
  ".ssh",
  ".aws",
  ".gnupg",
  ".docker",
  ".kube",
  ".password-store",
  "Keychains",
]);
const WRITE_DENY_DIRS = new Set([
  ".git",
  ".runtime",
  ".ssh",
  ".aws",
  ".gnupg",
  ".docker",
  "node_modules",
]);
const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  "coverage",
  ".turbo",
  ".cache",
  ".venv",
  "venv",
  "target",
]);

export const BINARY_FILES = [
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".bmp",
  ".ico",
  ".webp",
  ".tiff",
  ".tif",
  ".mp4",
  ".mov",
  ".avi",
  ".mkv",
  ".webm",
  ".wmv",
  ".flv",
  ".m4v",
  ".mpeg",
  ".mpg",
  ".mp3",
  ".wav",
  ".ogg",
  ".flac",
  ".aac",
  ".m4a",
  ".wma",
  ".aiff",
  ".opus",
  ".zip",
  ".tar",
  ".gz",
  ".bz2",
  ".7z",
  ".rar",
  ".xz",
  ".z",
  ".tgz",
  ".iso",
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".bin",
  ".o",
  ".a",
  ".obj",
  ".lib",
  ".app",
  ".msi",
  ".deb",
  ".rpm",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".odt",
  ".ods",
  ".odp",
  ".ttf",
  ".otf",
  ".woff",
  ".woff2",
  ".eot",
  ".pyc",
  ".pyo",
  ".class",
  ".jar",
  ".war",
  ".ear",
  ".node",
  ".wasm",
  ".rlib",
  ".sqlite",
  ".sqlite3",
  ".db",
  ".mdb",
  ".idx",
  ".psd",
  ".ai",
  ".eps",
  ".sketch",
  ".fig",
  ".xd",
  ".blend",
  ".3ds",
  ".max",
  ".swf",
  ".fla",
  ".lockb",
  ".dat",
  ".data",
];

const BINARY_EXTENSIONS = new Set(BINARY_FILES);

function binaryExtension(abs: string) {
  const extension = extname(basename(abs).toLowerCase());

  return BINARY_EXTENSIONS.has(extension) ? extension : null;
}

class ToolError extends Error {}

function inside(base: string, target: string) {
  return target === base || target.startsWith(base + sep);
}

function pathSegments(abs: string) {
  return abs.split(sep).filter(Boolean);
}

function display(abs: string, base: string) {
  return inside(base, abs) ? relative(base, abs) || "." : abs;
}

function denyRoot(abs: string) {
  return SYSTEM_ROOTS.find((root) => inside(root, abs)) ?? null;
}

function resolvePath(input: unknown, base: string) {
  if (typeof input !== "string" || input.trim() === "") {
    throw new ToolError("A path is required.");
  }

  if (input.includes("\0")) {
    throw new ToolError("The path contains a null byte.");
  }

  const absolute = resolve(base, input.trim());
  const denied = denyRoot(absolute);

  if (denied) {
    throw new ToolError(`System directories (${denied}) are off limits.`);
  }

  return absolute;
}

function assertReadable(abs: string) {
  const name = basename(abs);

  if (SECRET_FILES.some((pattern) => pattern.test(name))) {
    throw new ToolError(
      "Reading environment, credential or secret files is blocked.",
    );
  }

  const denied = pathSegments(abs).find((segment) =>
    READ_DENY_DIRS.has(segment),
  );

  if (denied) {
    throw new ToolError(`Reading inside ${denied} is blocked.`);
  }
}

function assertWritable(abs: string) {
  const name = basename(abs);

  if (SECRET_FILES.some((pattern) => pattern.test(name))) {
    throw new ToolError(
      "Writing environment, credential or secret files is blocked.",
    );
  }

  const denied = pathSegments(abs).find((segment) =>
    WRITE_DENY_DIRS.has(segment),
  );

  if (denied) {
    throw new ToolError(`Writing inside ${denied} is blocked.`);
  }
}

async function deepestRealPath(abs: string) {
  let current = abs;

  while (true) {
    try {
      return await realpath(current);
    } catch {
      const parent = dirname(current);

      if (parent === current) {
        return current;
      }

      current = parent;
    }
  }
}

async function assertAllowed(abs: string, write: boolean) {
  const real = await deepestRealPath(abs);
  const denied = denyRoot(real);

  if (denied) {
    throw new ToolError(`System directories (${denied}) are off limits.`);
  }

  if (write) {
    assertWritable(real);
    assertWritable(abs);
  } else {
    assertReadable(real);
    assertReadable(abs);
  }
}

async function looksBinary(abs: string) {
  const handle = await open(abs, "r");

  try {
    const buffer = Buffer.alloc(4096);
    const { bytesRead } = await handle.read(buffer, 0, 4096, 0);
    return buffer.subarray(0, bytesRead).includes(0);
  } finally {
    await handle.close();
  }
}

function failure(error: unknown): ToolResult {
  const code = (error as { code?: string }).code;

  if (error instanceof ToolError) {
    return { success: false, data: null, error: error.message };
  }

  if (code === "ENOENT") {
    return {
      success: false,
      data: null,
      error: "That file or directory does not exist.",
    };
  }

  if (code === "EACCES" || code === "EPERM") {
    return {
      success: false,
      data: null,
      error: "Permission denied for that path.",
    };
  }

  if (code === "EISDIR") {
    return { success: false, data: null, error: "That path is a directory." };
  }

  if (code === "ENOTDIR") {
    return {
      success: false,
      data: null,
      error: "A parent of that path is not a directory.",
    };
  }

  return {
    success: false,
    data: null,
    error: error instanceof Error ? error.message : "The tool call failed.",
  };
}

/**
 * Make it that it can read multiple files using this tool at once with a batch limit of reading 5 files at a time.
 */
export const readFileSchema: ToolSchema = {
  name: "read_file",
  description:
    "Read a file from any directory on the machine. Reads whole lines starting at offset (1-based) and stops at limit lines or max_bytes, whichever comes first. The returned has_more and next_offset fields tell you how to page; clipped_line is true when a single line was longer than max_bytes. Word, PowerPoint, Excel and OpenDocument files are converted to plain text before paging, so their paragraphs, slides and cells come back readable. Other binary formats (images, video, audio, archives, executables, databases and fonts) are refused before any read, as are environment files, credential files and system directories. Paths anywhere on the machine are allowed except those system directories.",
  parameters: {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "File path, relative to the working directory or absolute.",
      },
      offset: {
        type: "integer",
        description: "1-based line to start reading from.",
        default: 1,
        minimum: 1,
      },
      limit: {
        type: "integer",
        description: "Maximum number of lines to return.",
        default: DEFAULT_LINES,
        minimum: 1,
        maximum: MAX_LINES,
      },
      max_bytes: {
        type: "integer",
        description: "Maximum bytes of text to return.",
        default: DEFAULT_BYTES,
        minimum: MIN_BYTES,
        maximum: MAX_BYTES,
      },
    },
    required: ["path"],
    additionalProperties: false,
  },
};

export interface ReadFileOptions {
  path: string;
  offset?: number;
  limit?: number;
  max_bytes?: number;
}

function pageLines(
  lines: string[],
  offset: number,
  limit: number,
  maxBytes: number,
) {
  const kept: string[] = [];
  let bytes = 0;
  let clipped = false;
  let hasMore = false;

  for (let index = offset - 1; index < lines.length; index += 1) {
    if (kept.length >= limit) {
      hasMore = true;
      break;
    }

    const line = lines[index] as string;
    const size = Buffer.byteLength(line, "utf8") + 1;

    if (bytes + size > maxBytes) {
      if (kept.length === 0) {
        kept.push(line.slice(0, maxBytes - 1));
        bytes = maxBytes;
        clipped = true;
      }

      hasMore = true;
      break;
    }

    kept.push(line);
    bytes += size;
  }

  const endLine = offset + kept.length - 1;

  return {
    start_line: offset,
    end_line: endLine,
    lines: kept.length,
    bytes,
    has_more: hasMore,
    next_offset: hasMore && !clipped ? endLine + 1 : null,
    clipped_line: clipped,
    content: kept.join("\n"),
  };
}

export async function readFile(
  options: ReadFileOptions,
  context?: ToolContext | null,
): Promise<ToolResult> {
  try {
    const base = sessionCwd(context);
    const abs = resolvePath(options.path, base);
    await assertAllowed(abs, false);

    const info = await stat(abs);

    if (info.isDirectory()) {
      throw new ToolError(
        "That path is a directory. Use search_files to list its contents.",
      );
    }

    if (!info.isFile()) {
      throw new ToolError("That path is not a regular file.");
    }

    const offset = clamp(
      Math.floor(options.offset ?? 1),
      1,
      Number.MAX_SAFE_INTEGER,
    );
    const limit = clamp(
      Math.floor(options.limit ?? DEFAULT_LINES),
      1,
      MAX_LINES,
    );
    const maxBytes = clamp(
      Math.floor(options.max_bytes ?? DEFAULT_BYTES),
      MIN_BYTES,
      MAX_BYTES,
    );

    const extension = binaryExtension(abs);

    if (extension) {
      const extracted = isOfficeExtension(extension)
        ? await officeText(abs, extension)
        : null;

      if (extracted === null) {
        throw new ToolError(
          `That file is a binary ${extension} file (${info.size} bytes) and cannot be read as text.`,
        );
      }

      const page = pageLines(extracted.split("\n"), offset, limit, maxBytes);

      return {
        success: true,
        data: {
          path: display(abs, base),
          format: extension,
          total_bytes: info.size,
          ...page,
        },
        error: null,
      };
    }

    if (await looksBinary(abs)) {
      throw new ToolError("That file is binary and cannot be read as text.");
    }

    const stream = createReadStream(abs, { encoding: "utf8" });
    const reader = createInterface({ input: stream, crlfDelay: Infinity });
    const lines: string[] = [];

    let lineNumber = 0;
    let bytes = 0;
    let hasMore = false;
    let clipped = false;

    try {
      for await (const line of reader) {
        lineNumber += 1;

        if (lineNumber < offset) {
          continue;
        }

        if (lines.length >= limit) {
          hasMore = true;
          break;
        }

        const size = Buffer.byteLength(line, "utf8") + 1;

        if (bytes + size > maxBytes) {
          if (lines.length === 0) {
            lines.push(line.slice(0, maxBytes - 1));
            bytes = maxBytes;
            clipped = true;
          }

          hasMore = true;
          break;
        }

        lines.push(line);
        bytes += size;
      }
    } finally {
      reader.close();
      stream.destroy();
    }

    const endLine = offset + lines.length - 1;

    return {
      success: true,
      data: {
        path: display(abs, base),
        start_line: offset,
        end_line: endLine,
        lines: lines.length,
        bytes,
        total_bytes: info.size,
        has_more: hasMore,
        next_offset: hasMore && !clipped ? endLine + 1 : null,
        clipped_line: clipped,
        content: lines.join("\n"),
      },
      error: null,
    };
  } catch (error) {
    return failure(error);
  }
}

export const writeFileSchema: ToolSchema = {
  name: "write_file",
  description:
    "Create or update a file. Creates missing parent directories, replaces the whole file by default, or appends when mode is append. Returns created (new file), changed (content differed) and bytes. System directories, environment and credential files, secrets, and .git, .runtime and node_modules are refused.",
  parameters: {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "File path, relative to the working directory or absolute.",
      },
      content: {
        type: "string",
        description: "Full text to write or append.",
      },
      mode: {
        type: "string",
        description: "overwrite replaces the file, append adds to its end.",
        enum: ["overwrite", "append"],
        default: "overwrite",
      },
    },
    required: ["path", "content"],
    additionalProperties: false,
  },
};

export interface WriteFileOptions {
  path: string;
  content: string;
  mode?: "overwrite" | "append";
}

export async function writeFile(
  options: WriteFileOptions,
  context?: ToolContext | null,
): Promise<ToolResult> {
  try {
    const base = sessionCwd(context);
    const abs = resolvePath(options.path, base);
    await assertAllowed(abs, true);

    const content = typeof options.content === "string" ? options.content : "";
    const bytes = Buffer.byteLength(content, "utf8");

    if (bytes > MAX_FILE_BYTES) {
      throw new ToolError(
        `That content is ${bytes} bytes; the limit for one write is ${MAX_FILE_BYTES}. Split it into smaller files or writes.`,
      );
    }

    const mode = options.mode === "append" ? "append" : "overwrite";
    let existing: string | null = null;

    try {
      const info = await stat(abs);

      if (info.isDirectory()) {
        throw new ToolError("That path is a directory.");
      }

      existing = await read(abs, "utf8");
    } catch (error) {
      if (error instanceof ToolError) {
        throw error;
      }
    }

    if (mode === "overwrite" && existing === content) {
      return {
        success: true,
        data: {
          path: display(abs, base),
          mode,
          bytes,
          created: false,
          changed: false,
        },
        error: null,
      };
    }

    await mkdir(dirname(abs), { recursive: true });

    if (mode === "append") {
      await appendFile(abs, content, "utf8");
    } else {
      await write(abs, content, "utf8");
    }

    return {
      success: true,
      data: {
        path: display(abs, base),
        mode,
        bytes,
        created: existing === null,
        changed: true,
      },
      error: null,
    };
  } catch (error) {
    return failure(error);
  }
}

export const patchSchema: ToolSchema = {
  name: "patch_file",
  description:
    "Replace an exact string inside a file. old_string must match the file byte for byte and must occur exactly once unless replace_all is true; add a few surrounding lines to make it unique. Fails when the string is missing or ambiguous, so a wrong edit leaves the file untouched. Refused for environment, credential and .git paths.",
  parameters: {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "File path, relative to the working directory or absolute.",
      },
      old_string: {
        type: "string",
        description: "Exact text to replace, including indentation.",
      },
      new_string: {
        type: "string",
        description: "Replacement text. Use an empty string to delete.",
      },
      replace_all: {
        type: "boolean",
        description:
          "Replace every occurrence instead of requiring a unique one.",
        default: false,
      },
    },
    required: ["path", "old_string", "new_string"],
    additionalProperties: false,
  },
};

export interface PatchOptions {
  path: string;
  old_string: string;
  new_string: string;
  replace_all?: boolean;
}

function countOccurrences(text: string, needle: string) {
  return text.split(needle).length - 1;
}

export async function patchFile(
  options: PatchOptions,
  context?: ToolContext | null,
): Promise<ToolResult> {
  try {
    const base = sessionCwd(context);
    const abs = resolvePath(options.path, base);
    await assertAllowed(abs, true);

    const oldString =
      typeof options.old_string === "string" ? options.old_string : "";
    const newString =
      typeof options.new_string === "string" ? options.new_string : "";

    if (oldString === "") {
      throw new ToolError("old_string must not be empty.");
    }

    if (oldString === newString) {
      throw new ToolError("old_string and new_string are identical.");
    }

    const info = await stat(abs);

    if (!info.isFile()) {
      throw new ToolError("That path is not a regular file.");
    }

    const extension = binaryExtension(abs);

    if (extension) {
      throw new ToolError(
        `That file is a binary ${extension} file and cannot be patched as text.`,
      );
    }

    if (info.size > MAX_FILE_BYTES) {
      throw new ToolError(
        `That file is ${info.size} bytes; patching stops at ${MAX_FILE_BYTES}.`,
      );
    }

    const current = await read(abs, "utf8");

    if (current.includes("\0")) {
      throw new ToolError("That file is binary and cannot be patched.");
    }

    const occurrences = countOccurrences(current, oldString);

    if (occurrences === 0) {
      throw new ToolError("old_string was not found in the file.");
    }

    if (occurrences > 1 && options.replace_all !== true) {
      throw new ToolError(
        `old_string appears ${occurrences} times. Add surrounding context or set replace_all.`,
      );
    }

    const updated =
      options.replace_all === true
        ? current.split(oldString).join(newString)
        : current.replace(oldString, newString);

    const bytes = Buffer.byteLength(updated, "utf8");

    if (bytes > MAX_FILE_BYTES) {
      throw new ToolError(
        `The patched file would be ${bytes} bytes; the limit is ${MAX_FILE_BYTES}.`,
      );
    }

    await write(abs, updated, "utf8");

    return {
      success: true,
      data: {
        path: display(abs, base),
        replacements: options.replace_all === true ? occurrences : 1,
        bytes,
      },
      error: null,
    };
  } catch (error) {
    return failure(error);
  }
}

export const searchFilesSchema: ToolSchema = {
  name: "search_files",
  description:
    "Search any directory for files by path glob and optionally by content. Without query it lists files whose path matches glob; with query it runs that regular expression against the matching files and returns path, line number and text per match. Skips node_modules, .git, build output, hidden files and secret or environment files, refuses system directories and secret or environment files, and stops after limit results.",
  parameters: {
    type: "object",
    properties: {
      glob: {
        type: "string",
        description:
          "Glob matched against file paths, for example src/**/*.ts.",
        default: "**/*",
      },
      query: {
        type: "string",
        description: "Regular expression matched against file contents.",
      },
      path: {
        type: "string",
        description:
          "Directory to search in, relative to the working directory or absolute.",
        default: ".",
      },
      limit: {
        type: "integer",
        description: "Maximum number of results to return.",
        default: DEFAULT_RESULTS,
        minimum: 1,
        maximum: MAX_RESULTS,
      },
      case_sensitive: {
        type: "boolean",
        description: "Match the query case sensitively.",
        default: false,
      },
      include_hidden: {
        type: "boolean",
        description: "Include dot files and dot directories.",
        default: false,
      },
    },
    required: [],
    additionalProperties: false,
  },
};

export interface SearchFilesOptions {
  glob?: string;
  query?: string;
  path?: string;
  limit?: number;
  case_sensitive?: boolean;
  include_hidden?: boolean;
}

function globToRegExp(glob: string) {
  const normalized = glob.trim().replace(/^\.\//, "");
  let source = "";

  for (let index = 0; index < normalized.length; index += 1) {
    const char = normalized.charAt(index);

    if (char === "*") {
      if (normalized[index + 1] === "*") {
        index += 1;

        if (normalized[index + 1] === "/") {
          index += 1;
          source += "(?:.*/)?";
        } else {
          source += ".*";
        }
      } else {
        source += "[^/]*";
      }
    } else if (char === "?") {
      source += "[^/]";
    } else if ("\\^$.|+()[]{}".includes(char)) {
      source += `\\${char}`;
    } else {
      source += char;
    }
  }

  return new RegExp(`(?:^|/)${source}$`);
}

async function walk(
  start: string,
  includeHidden: boolean,
  onFile: (abs: string) => boolean,
) {
  let scanned = 0;
  const stack = [start];

  while (stack.length > 0) {
    const dir = stack.pop() as string;
    let entries;

    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (!includeHidden && entry.name.startsWith(".")) {
        continue;
      }

      if (SECRET_FILES.some((pattern) => pattern.test(entry.name))) {
        continue;
      }

      const abs = join(dir, entry.name);

      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name) || READ_DENY_DIRS.has(entry.name)) {
          continue;
        }

        if (denyRoot(abs)) {
          continue;
        }

        stack.push(abs);
        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      scanned += 1;

      if (scanned > MAX_SCAN_FILES) {
        return;
      }

      if (onFile(abs) === false) {
        return;
      }
    }
  }
}

export async function searchFiles(
  options: SearchFilesOptions,
  context?: ToolContext | null,
): Promise<ToolResult> {
  try {
    const cwd = sessionCwd(context);
    const base = options.path ? resolvePath(options.path, cwd) : cwd;
    await assertAllowed(base, false);

    const info = await stat(base);

    if (!info.isFile() && !info.isDirectory()) {
      throw new ToolError("That path cannot be searched.");
    }

    const rawGlob = typeof options.glob === "string" ? options.glob.trim() : "";
    const matcher = globToRegExp(rawGlob === "" ? "**/*" : rawGlob);
    const limit = clamp(
      Math.floor(options.limit ?? DEFAULT_RESULTS),
      1,
      MAX_RESULTS,
    );
    const rawQuery =
      typeof options.query === "string" ? options.query.trim() : "";
    const caseSensitive = options.case_sensitive === true;
    const includeHidden = options.include_hidden === true;

    let pattern: RegExp | null = null;

    if (rawQuery !== "") {
      try {
        pattern = new RegExp(rawQuery, caseSensitive ? "" : "i");
      } catch {
        throw new ToolError("The query is not a valid regular expression.");
      }
    }

    const single = info.isFile();
    const candidates: string[] = [];

    await walk(single ? dirname(base) : base, includeHidden, (abs) => {
      if (single && abs !== base) {
        return true;
      }

      if (!single && !matcher.test(abs.split(sep).join("/"))) {
        return true;
      }

      candidates.push(abs);

      return candidates.length < MAX_SCAN_FILES;
    });

    if (!pattern) {
      const files = candidates.slice(0, limit).map((file) => display(file, cwd));

      return {
        success: true,
        data: {
          mode: "files",
          count: files.length,
          truncated: candidates.length > files.length,
          files,
        },
        error: null,
      };
    }

    const matches: { path: string; line: number; text: string }[] = [];
    let truncated = false;

    for (const abs of candidates) {
      const fileInfo = await stat(abs).catch(() => null);

      if (!fileInfo || !fileInfo.isFile() || fileInfo.size > MAX_FILE_BYTES) {
        continue;
      }

      if (binaryExtension(abs) || (await looksBinary(abs))) {
        continue;
      }

      const text = await read(abs, "utf8").catch(() => null);

      if (text === null) {
        continue;
      }

      const lines = text.split("\n");

      for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index] as string;

        if (!pattern.test(line)) {
          continue;
        }

        matches.push({
          path: display(abs, cwd),
          line: index + 1,
          text: line.trim().slice(0, MAX_MATCH_TEXT),
        });

        if (matches.length >= limit) {
          truncated = true;
          break;
        }
      }

      if (matches.length >= limit) {
        break;
      }
    }

    return {
      success: true,
      data: {
        mode: "content",
        count: matches.length,
        truncated,
        matches,
      },
      error: null,
    };
  } catch (error) {
    return failure(error);
  }
}
