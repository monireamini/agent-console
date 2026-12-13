import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { chunkDocument, type Chunk } from "./chunker";

// Server only. Files are sorted, so the chunk order is the same on every machine.
// The build cannot know `directory`, so it must not guess which files to trace (turbopackIgnore).
// next.config.ts lists them instead.
export async function loadChunks(
  directory = path.join(process.cwd(), "knowledge"),
): Promise<Chunk[]> {
  const files = (await readdir(/*turbopackIgnore: true*/ directory))
    .filter((file) => file.endsWith(".md"))
    .sort();
  const documents = await Promise.all(
    files.map(async (file) => {
      const markdown = await readFile(
        /*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ directory, file),
        "utf8",
      );
      return chunkDocument(path.basename(file, ".md"), markdown);
    }),
  );
  return documents.flat();
}
