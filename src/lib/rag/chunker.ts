// Cuts one markdown document into chunks that can be searched and cited. Pure, no file access.
export type Chunk = {
  id: string;
  documentId: string;
  title: string;
  heading: string;
  text: string;
};

export const MAX_CHUNK_LENGTH = 800;

type Section = { heading: string; lines: string[] };

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
}

function splitSections(lines: string[]): Section[] {
  let current: Section = { heading: "Intro", lines: [] };
  const sections = [current];
  for (const line of lines) {
    if (line.startsWith("## ")) {
      current = { heading: line.slice(3).trim(), lines: [] };
      sections.push(current);
    } else {
      current.lines.push(line);
    }
  }
  return sections;
}

// Fills each part with whole paragraphs. The last paragraph of a part is repeated in the next
// one, so a thought that crosses the border is not lost.
function packParagraphs(paragraphs: string[], maxLength: number): string[] {
  const join = (list: string[]) => list.join("\n\n");
  const parts: string[] = [];
  let current: string[] = [];
  for (const paragraph of paragraphs) {
    if (current.length > 0 && join([...current, paragraph]).length > maxLength) {
      parts.push(join(current));
      const overlap = current.slice(-1);
      current = join([...overlap, paragraph]).length <= maxLength ? overlap : [];
    }
    current.push(paragraph);
  }
  if (current.length > 0) parts.push(join(current));
  return parts;
}

export function chunkDocument(
  documentId: string,
  markdown: string,
  maxLength = MAX_CHUNK_LENGTH,
): Chunk[] {
  const [first = "", ...rest] = markdown.replace(/\r\n/g, "\n").split("\n");
  if (!first.startsWith("# ")) {
    throw new Error(`Document "${documentId}" must start with a "# " title.`);
  }
  const title = first.slice(2).trim();

  return splitSections(rest).flatMap(({ heading, lines }) => {
    const paragraphs = lines
      .join("\n")
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter((paragraph) => paragraph !== "");

    return packParagraphs(paragraphs, maxLength).map((text, index) => ({
      id: `${documentId}#${slugify(heading)}${index === 0 ? "" : `-${index + 1}`}`,
      documentId,
      title,
      heading,
      text,
    }));
  });
}
