import { inflateRawSync } from "node:zlib";

interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  offset: number;
}

const OFFICE_EXTENSIONS = new Set([
  ".docx",
  ".pptx",
  ".xlsx",
  ".odt",
  ".ods",
  ".odp",
]);

export const OFFICE_MAX_BYTES = 20 * 1024 * 1024;

export function isOfficeExtension(extension: string) {
  return OFFICE_EXTENSIONS.has(extension);
}

function findEndOfCentralDirectory(buffer: Buffer) {
  const start = Math.max(0, buffer.length - 66_000);

  for (let index = buffer.length - 22; index >= start; index -= 1) {
    if (buffer.readUInt32LE(index) === 0x06054b50) {
      return index;
    }
  }

  return -1;
}

function readEntries(buffer: Buffer): ZipEntry[] {
  const eocd = findEndOfCentralDirectory(buffer);

  if (eocd < 0) {
    return [];
  }

  const count = buffer.readUInt16LE(eocd + 10);
  let pointer = buffer.readUInt32LE(eocd + 16);
  const entries: ZipEntry[] = [];

  for (let index = 0; index < count; index += 1) {
    if (pointer + 46 > buffer.length) {
      break;
    }

    if (buffer.readUInt32LE(pointer) !== 0x02014b50) {
      break;
    }

    const method = buffer.readUInt16LE(pointer + 10);
    const compressedSize = buffer.readUInt32LE(pointer + 20);
    const nameLength = buffer.readUInt16LE(pointer + 28);
    const extraLength = buffer.readUInt16LE(pointer + 30);
    const commentLength = buffer.readUInt16LE(pointer + 32);
    const offset = buffer.readUInt32LE(pointer + 42);
    const name = buffer
      .subarray(pointer + 46, pointer + 46 + nameLength)
      .toString("utf8");

    entries.push({ name, method, compressedSize, offset });
    pointer += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}

function readEntry(buffer: Buffer, entry: ZipEntry) {
  const pointer = entry.offset;

  if (pointer + 30 > buffer.length) {
    return null;
  }

  if (buffer.readUInt32LE(pointer) !== 0x04034b50) {
    return null;
  }

  const nameLength = buffer.readUInt16LE(pointer + 26);
  const extraLength = buffer.readUInt16LE(pointer + 28);
  const start = pointer + 30 + nameLength + extraLength;
  const data = buffer.subarray(start, start + entry.compressedSize);

  if (entry.method === 0) {
    return data;
  }

  if (entry.method === 8) {
    try {
      return inflateRawSync(data);
    } catch {
      return null;
    }
  }

  return null;
}

function entryText(buffer: Buffer, entries: ZipEntry[], name: string) {
  const entry = entries.find((item) => item.name === name);

  if (!entry) {
    return null;
  }

  const data = readEntry(buffer, entry);

  return data ? data.toString("utf8") : null;
}

function decodeXml(text: string) {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&");
}

function tidy(text: string) {
  return text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function docxText(xml: string) {
  const text = xml
    .replace(/<w:tab\b[^>]*\/>/g, "\t")
    .replace(/<w:br\b[^>]*\/>/g, "\n")
    .replace(/<w:p\b[^>]*>/g, "\n")
    .replace(/<w:tr\b[^>]*>/g, "\n")
    .replace(/<w:tc\b[^>]*>/g, "\t")
    .replace(/<[^>]+>/g, "");

  return tidy(decodeXml(text));
}

function odtText(xml: string) {
  const text = xml
    .replace(/<text:tab\b[^>]*\/>/g, "\t")
    .replace(/<text:line-break\b[^>]*\/>/g, "\n")
    .replace(/<text:p\b[^>]*>/g, "\n")
    .replace(/<text:h\b[^>]*>/g, "\n")
    .replace(/<[^>]+>/g, "");

  return tidy(decodeXml(text));
}

function pptxText(buffer: Buffer, entries: ZipEntry[]) {
  const slides = entries
    .filter((entry) => /^ppt\/slides\/slide\d+\.xml$/.test(entry.name))
    .sort((left, right) => {
      const leftIndex = Number(left.name.match(/(\d+)\.xml$/)?.[1] ?? 0);
      const rightIndex = Number(right.name.match(/(\d+)\.xml$/)?.[1] ?? 0);

      return leftIndex - rightIndex;
    });

  const parts: string[] = [];

  for (const slide of slides) {
    const data = readEntry(buffer, slide);

    if (!data) {
      continue;
    }

    const text = decodeXml(
      data
        .toString("utf8")
        .replace(/<a:br\b[^>]*\/>/g, "\n")
        .replace(/<a:p\b[^>]*>/g, "\n")
        .replace(/<[^>]+>/g, ""),
    );

    const cleaned = tidy(text);

    if (cleaned !== "") {
      parts.push(cleaned);
    }
  }

  return parts.join("\n\n");
}

function sharedStrings(buffer: Buffer, entries: ZipEntry[]) {
  const xml = entryText(buffer, entries, "xl/sharedStrings.xml");

  if (!xml) {
    return [];
  }

  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((match) =>
    tidy(decodeXml((match[1] ?? "").replace(/<[^>]+>/g, ""))),
  );
}

function sheetText(xml: string, strings: string[]) {
  const rows: string[] = [];

  for (const row of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];

    for (const cell of (row[1] ?? "").matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attributes = cell[1] ?? "";
      const body = cell[2] ?? "";
      const value = body.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "";
      const inline = body.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/)?.[1];

      if (inline !== undefined) {
        cells.push(decodeXml(inline));
      } else if (/t="s"/.test(attributes)) {
        cells.push(strings[Number(value)] ?? "");
      } else {
        cells.push(decodeXml(value));
      }
    }

    if (cells.some((cell) => cell !== "")) {
      rows.push(cells.join("\t"));
    }
  }

  return tidy(rows.join("\n"));
}

function xlsxText(buffer: Buffer, entries: ZipEntry[]) {
  const strings = sharedStrings(buffer, entries);
  const sheets = entries
    .filter((entry) => /^xl\/worksheets\/sheet\d+\.xml$/.test(entry.name))
    .sort((left, right) => {
      const leftIndex = Number(left.name.match(/(\d+)\.xml$/)?.[1] ?? 0);
      const rightIndex = Number(right.name.match(/(\d+)\.xml$/)?.[1] ?? 0);

      return leftIndex - rightIndex;
    });

  const parts: string[] = [];

  for (const sheet of sheets) {
    const data = readEntry(buffer, sheet);

    if (!data) {
      continue;
    }

    const text = sheetText(data.toString("utf8"), strings);

    if (text !== "") {
      parts.push(text);
    }
  }

  return parts.join("\n\n");
}

export async function officeText(abs: string, extension: string) {
  const buffer = Buffer.from(await Bun.file(abs).arrayBuffer());

  if (buffer.length > OFFICE_MAX_BYTES) {
    return null;
  }

  const entries = readEntries(buffer);

  if (entries.length === 0) {
    return null;
  }

  if (extension === ".docx") {
    const xml = entryText(buffer, entries, "word/document.xml");

    return xml === null ? null : docxText(xml);
  }

  if (extension === ".pptx") {
    return pptxText(buffer, entries);
  }

  if (extension === ".xlsx") {
    return xlsxText(buffer, entries);
  }

  if (extension === ".odt" || extension === ".ods" || extension === ".odp") {
    const xml =
      entryText(buffer, entries, "content.xml") ??
      entryText(buffer, entries, "content/content.xml");

    return xml === null ? null : odtText(xml);
  }

  return null;
}
