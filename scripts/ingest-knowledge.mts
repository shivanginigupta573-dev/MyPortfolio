
import { createHash } from "node:crypto";
import {
  mkdir,
  readFile,
  readdir,
  writeFile,
} from "node:fs/promises";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

// ------------------------------------------
// 1. TYPES
// ------------------------------------------

type Heading = {
  level: number;
  title: string;
};

type Section = {
  headingPath: Heading[];
  body: string;
};

type DocumentFrontmatter = {
  topic: string | null;
  route: string | null;
  sourceReferences: string[];
};

type KnowledgeChunk = {
  id: string;
  text: string;
  metadata: {
    source: string;
    section: string;
    headingPath: string[];
    project: string | null;
    chunkIndex: number;
    topic: string | null;
    route: string | null;
    sourceReferences: string[];
  };
};

// ------------------------------------------
// 2. CONFIGURATION
// ------------------------------------------

const ROOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

const KNOWLEDGE_DIR = path.join(
  ROOT_DIR,
  "data",
  "knowledge"
);

const OUTPUT_PATH = path.join(
  ROOT_DIR,
  "data",
  "processed",
  "chunks.json"
);

const MAX_CHUNK_CHARS = 1200;

// ------------------------------------------
// 3. LOAD MARKDOWN FILES RECURSIVELY
// ------------------------------------------

async function findMarkdownFiles(
  directory: string
): Promise<string[]> {
  const entries = await readdir(directory, {
    withFileTypes: true,
  });

  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      const nestedFiles = await findMarkdownFiles(fullPath);
      files.push(...nestedFiles);
    } else if (
      entry.isFile() &&
      entry.name.toLowerCase().endsWith(".md")
    ) {
      files.push(fullPath);
    }
  }

  return files.sort();
}

// ------------------------------------------
// 4. EXTRACT FRONTMATTER
// ------------------------------------------

function extractFrontmatter(markdown: string): {
  body: string;
  metadata: DocumentFrontmatter;
} {
  const normalized = markdown.replace(/\r\n?/g, "\n");

  const match = normalized.match(
    /^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/
  );

  const emptyMetadata: DocumentFrontmatter = {
    topic: null,
    route: null,
    sourceReferences: [],
  };

  if (!match) {
    if (/^---(?:[ \t]*\n|$)/.test(normalized)) {
      throw new Error("Malformed frontmatter: closing delimiter not found.");
    }

    return {
      body: normalized,
      metadata: emptyMetadata,
    };
  }

  const fields: Record<string, string> = {};

  for (const line of match[1].split("\n")) {
    if (!line.trim()) {
      continue;
    }

    const colonIndex = line.indexOf(":");

    if (colonIndex <= 0) {
      throw new Error(`Malformed frontmatter field: ${line}`);
    }

    const key = line.slice(0, colonIndex).trim();
    const value = line.slice(colonIndex + 1).trim();

    if (!["topic", "route", "source"].includes(key)) {
      throw new Error(`Unsupported frontmatter field: ${key}`);
    }

    if (Object.hasOwn(fields, key)) {
      throw new Error(`Duplicate frontmatter field: ${key}`);
    }

    if (!value) {
      throw new Error(`Frontmatter field "${key}" cannot be empty.`);
    }

    fields[key] = value;
  }

  return {
    body: normalized.slice(match[0].length),
    metadata: {
      topic: fields.topic || null,
      route: fields.route || null,

      // The source field contains semicolon-separated references.
      sourceReferences: (fields.source || "")
        .split(";")
        .map((reference) => reference.trim())
        .filter(Boolean),
    },
  };
}

// ------------------------------------------
// 5. PARSE MARKDOWN INTO SECTIONS
// ------------------------------------------

function parseMarkdownSections(markdown: string): Section[] {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");

  const sections: Section[] = [];
  const headingStack: Heading[] = [];

  let currentHeadingPath: Heading[] = [];
  let currentBodyLines: string[] = [];
  let hasCurrentSection = false;

  let activeFence: {
    character: string;
    length: number;
  } | null = null;

  for (const line of lines) {
    // Detect Markdown code fences.
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);

    if (fenceMatch) {
      const character = fenceMatch[1][0];
      const length = fenceMatch[1].length;

      if (activeFence === null) {
        activeFence = {
          character,
          length,
        };
      } else if (
        activeFence.character === character &&
        length >= activeFence.length
      ) {
        activeFence = null;
      }
    }

    // Headings inside fenced code blocks are not real headings.
    const headingMatch =
      activeFence === null
        ? line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/)
        : null;

    if (headingMatch) {
      // Save the previous section.
      if (hasCurrentSection) {
        sections.push({
          headingPath: currentHeadingPath,
          body: currentBodyLines.join("\n").trim(),
        });
      }

      const level = headingMatch[1].length;
      const title = headingMatch[2].trim();

      // Remove headings at the same or deeper level.
      while (
        headingStack.length > 0 &&
        headingStack[headingStack.length - 1].level >= level
      ) {
        headingStack.pop();
      }

      headingStack.push({
        level,
        title,
      });

      currentHeadingPath = [...headingStack];
      currentBodyLines = [];
      hasCurrentSection = true;
    } else {
      if (!hasCurrentSection) {
        currentHeadingPath = [];
        hasCurrentSection = true;
      }

      currentBodyLines.push(line);
    }
  }

  // Save the final section.
  if (hasCurrentSection) {
    sections.push({
      headingPath: currentHeadingPath,
      body: currentBodyLines.join("\n").trim(),
    });
  }

  return sections.filter(
    (section) => section.body.length > 0
  );
}

// ------------------------------------------
// 6. SPLIT LONG PARAGRAPHS
// ------------------------------------------

function splitLongParagraph(
  paragraph: string,
  maxChars: number
): string[] {
  if (paragraph.length <= maxChars) {
    return [paragraph];
  }

  const sentences = paragraph.split(/(?<=[.!?])\s+/);

  const result: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    // Handle an individual sentence that exceeds the limit.
    if (sentence.length > maxChars) {
      if (current) {
        result.push(current);
        current = "";
      }

      // Split oversized sentences at word boundaries.
      let wordChunk = "";

      for (const word of sentence.split(/\s+/)) {
        if (word.length > maxChars) {
          if (wordChunk) {
            result.push(wordChunk);
            wordChunk = "";
          }

          for (let offset = 0; offset < word.length; offset += maxChars) {
            result.push(word.slice(offset, offset + maxChars));
          }

          continue;
        }

        if (!wordChunk) {
          wordChunk = word;
        } else if (
          wordChunk.length + 1 + word.length <= maxChars
        ) {
          wordChunk += ` ${word}`;
        } else {
          result.push(wordChunk);
          wordChunk = word;
        }
      }

      if (wordChunk) {
        result.push(wordChunk);
      }

      continue;
    }

    const candidate = current
      ? `${current} ${sentence}`
      : sentence;

    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) {
        result.push(current);
      }

      current = sentence;
    }
  }

  if (current) {
    result.push(current);
  }

  return result;
}

// ------------------------------------------
// 7. CHUNK A MARKDOWN SECTION
// ------------------------------------------

function chunkSection(section: Section): string[] {
  // Preserve the complete heading hierarchy.
  const headingText = section.headingPath
    .map(
      (heading) =>
        `${"#".repeat(heading.level)} ${heading.title}`
    )
    .join("\n");

  const headingPrefix = headingText
    ? `${headingText}\n\n`
    : "";

  // Reserve room for the heading in each chunk.
  const contentBudget = MAX_CHUNK_CHARS - headingPrefix.length;

  if (contentBudget < 1) {
    throw new Error(
      `Heading hierarchy exceeds the ${MAX_CHUNK_CHARS}-character chunk limit.`
    );
  }

  // First split by paragraph boundaries.
  const paragraphs = section.body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  // Split paragraphs that are too large.
  const pieces = paragraphs.flatMap((paragraph) =>
    splitLongParagraph(paragraph, contentBudget)
  );

  const groups: string[][] = [];

  let currentGroup: string[] = [];
  let currentLength = 0;

  for (const piece of pieces) {
    const separatorLength =
      currentGroup.length > 0 ? 2 : 0;

    const candidateLength =
      currentLength + separatorLength + piece.length;

    if (
      currentGroup.length > 0 &&
      candidateLength > contentBudget
    ) {
      groups.push(currentGroup);

      currentGroup = [];
      currentLength = 0;
    }

    if (currentGroup.length > 0) {
      currentLength += 2;
    }

    currentGroup.push(piece);
    currentLength += piece.length;
  }

  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }

  // Attach heading context to every resulting chunk.
  return groups.map((group) => {
    const content = group.join("\n\n");

    return headingPrefix
      ? `${headingPrefix}${content}`
      : content;
  });
}

// ------------------------------------------
// 8. GENERATE DETERMINISTIC CHUNK IDS
// ------------------------------------------

function createChunkId(
  source: string,
  sectionIndex: number,
  partIndex: number,
  text: string
): string {
  const hash = createHash("sha256")
    .update(
      `${source}\n${sectionIndex}\n${partIndex}\n${text}`
    )
    .digest("hex")
    .slice(0, 16);

  const sourceSlug = source
    .replace(/\.md$/i, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

  return `${sourceSlug}-${hash}`;
}

// ------------------------------------------
// 9. CONVERT ONE DOCUMENT INTO CHUNKS
// ------------------------------------------

function chunkDocument(
  markdown: string,
  source: string
): KnowledgeChunk[] {
  // Extract document metadata before parsing sections.
  const {
    body,
    metadata: documentMetadata,
  } = extractFrontmatter(markdown);

  const sections = parseMarkdownSections(body);

  // Identify project-specific documents.
  const project = source.startsWith(
    "data/knowledge/projects/"
  )
    ? path.basename(source, ".md")
    : null;

  const chunks: KnowledgeChunk[] = [];

  for (
    let sectionIndex = 0;
    sectionIndex < sections.length;
    sectionIndex++
  ) {
    const section = sections[sectionIndex];

    const headingPath = section.headingPath.map(
      (heading) => heading.title
    );

    const sectionName = headingPath.length > 0
      ? headingPath.join(" > ")
      : "Introduction";

    const textParts = chunkSection(section);

    textParts.forEach((text, partIndex) => {
      chunks.push({
        id: createChunkId(
          source,
          sectionIndex,
          partIndex,
          text
        ),

        text,

        metadata: {
          // Document-level information.
          source,
          project,
          topic: documentMetadata.topic,
          route: documentMetadata.route,
          sourceReferences: documentMetadata.sourceReferences,

          // Section-level information.
          section: sectionName,
          headingPath,

          // Position within this document.
          chunkIndex: chunks.length,
        },
      });
    });
  }

  return chunks;
}

// ------------------------------------------
// 10. MAIN INGESTION PIPELINE
// ------------------------------------------

async function main(): Promise<void> {
  console.log("Starting knowledge ingestion...\n");

  // Load source files.
  const files = await findMarkdownFiles(KNOWLEDGE_DIR);

  if (files.length === 0) {
    throw new Error(
      "No Markdown files found in data/knowledge."
    );
  }

  const allChunks: KnowledgeChunk[] = [];

  // Process every document.
  for (const filePath of files) {
    const markdown = await readFile(filePath, "utf8");

    // Store source paths in a consistent format.
    const source = path
      .relative(ROOT_DIR, filePath)
      .split(path.sep)
      .join("/");

    const documentChunks = chunkDocument(
      markdown,
      source
    );

    allChunks.push(...documentChunks);

    console.log(
      `${source} -> ${documentChunks.length} chunks`
    );
  }

  // Validate chunk IDs.
  const ids = allChunks.map((chunk) => chunk.id);

  if (new Set(ids).size !== ids.length) {
    throw new Error(
      "Duplicate chunk IDs detected."
    );
  }

  // Validate generated content.
  if (allChunks.length === 0) {
    throw new Error(
      "No chunks were generated."
    );
  }

  const emptyChunks = allChunks.filter(
    (chunk) => !chunk.text.trim()
  );

  if (emptyChunks.length > 0) {
    throw new Error(
      `${emptyChunks.length} empty chunks detected.`
    );
  }

  // Prepare final JSON.
  const output = {
    schemaVersion: 1,
    sourceCount: files.length,
    chunkCount: allChunks.length,
    chunks: allChunks,
  };

  // Create output directory if necessary.
  await mkdir(
    path.dirname(OUTPUT_PATH),
    { recursive: true }
  );

  // Rebuild the complete output on every run.
  await writeFile(
    OUTPUT_PATH,
    `${JSON.stringify(output, null, 2)}\n`,
    "utf8"
  );

  console.log("\nIngestion complete.");
  console.log(`Sources: ${files.length}`);
  console.log(`Total chunks: ${allChunks.length}`);
  console.log(`Output: ${path.relative(ROOT_DIR, OUTPUT_PATH)}`);
}

// ------------------------------------------
// 11. ERROR HANDLING
// ------------------------------------------

main().catch((error: unknown) => {
  console.error("\nIngestion failed:", error);
  process.exitCode = 1;
});
