
import { GoogleGenAI } from "@google/genai";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

// -------------------- Configuration --------------------

const MODEL = "gemini-embedding-001";
const DIMENSIONS = 768;
const DEFAULT_TOP_K = 5;

const EMBEDDINGS_PATH = path.join(
  process.cwd(),
  "data/processed/embeddings.json"
);

// -------------------- Types --------------------

interface KnowledgeChunk {
  id: string;
  text: string;
  metadata: Record<string, unknown> & {
    source: string;
    section: string;
  };
}

interface EmbeddedChunk extends KnowledgeChunk {
  embedding: number[];
}

interface EmbeddingFile {
  schemaVersion: number;
  model: string;
  dimensions: number;
  taskType: string;
  sourceChunkFile: string;
  sourceSchemaVersion: number;
  chunkCount: number;
  chunks: EmbeddedChunk[];
}

interface SearchResult {
  chunk: KnowledgeChunk;
  score: number;
}

// -------------------- Validation --------------------

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

export function parseEmbeddingFile(value: unknown): EmbeddingFile {
  if (!isRecord(value) || !Array.isArray(value.chunks)) {
    throw new Error("Invalid embeddings.json structure");
  }

  if (
    value.schemaVersion !== 1 ||
    value.model !== MODEL ||
    value.dimensions !== DIMENSIONS ||
    value.taskType !== "RETRIEVAL_DOCUMENT" ||
    typeof value.sourceChunkFile !== "string" ||
    !value.sourceChunkFile.trim() ||
    typeof value.sourceSchemaVersion !== "number" ||
    !Number.isInteger(value.sourceSchemaVersion) ||
    value.sourceSchemaVersion < 1 ||
    typeof value.chunkCount !== "number" ||
    !Number.isInteger(value.chunkCount) ||
    value.chunkCount < 0
  ) {
    throw new Error("Embedding configuration mismatch");
  }

  const chunks = value.chunks.map((item, index) => {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      !item.id.trim() ||
      typeof item.text !== "string" ||
      !item.text.trim() ||
      !isRecord(item.metadata) ||
      typeof item.metadata.source !== "string" ||
      !item.metadata.source.trim() ||
      typeof item.metadata.section !== "string" ||
      !item.metadata.section.trim() ||
      !Array.isArray(item.embedding)
    ) {
      throw new Error(`Invalid embedded chunk at index ${index}`);
    }

    const embedding = item.embedding;

    if (
      embedding.length !== DIMENSIONS ||
      !embedding.every(
        (number): number is number =>
          typeof number === "number" &&
          Number.isFinite(number)
      )
    ) {
      throw new Error(`Invalid vector at chunk index ${index}`);
    }

    const normalizedEmbedding = normalizeVector(embedding);

    return {
      id: item.id,
      text: item.text,
      metadata: {
        ...item.metadata,
        source: item.metadata.source,
        section: item.metadata.section,
      },
      embedding: normalizedEmbedding,
    };
  });

  if (chunks.length !== value.chunkCount) {
    throw new Error("Embedding chunk count mismatch");
  }

  const ids = new Set(chunks.map((chunk) => chunk.id));

  if (ids.size !== chunks.length) {
    throw new Error("Duplicate embedded chunk IDs detected");
  }

  return {
    schemaVersion: value.schemaVersion,
    model: value.model,
    dimensions: value.dimensions,
    taskType: value.taskType,
    sourceChunkFile: value.sourceChunkFile,
    sourceSchemaVersion: value.sourceSchemaVersion,
    chunkCount: value.chunkCount,
    chunks,
  };
}

// -------------------- Vector Operations --------------------

function normalizeVector(values: number[]): number[] {
  if (values.length !== DIMENSIONS) {
    throw new Error(
      `Expected ${DIMENSIONS} dimensions, received ${values.length}`
    );
  }

  if (!values.every(Number.isFinite)) {
    throw new Error("Vector contains invalid numerical values");
  }

  const magnitude = Math.sqrt(
    values.reduce((sum, value) => sum + value * value, 0)
  );

  if (!Number.isFinite(magnitude) || magnitude === 0) {
    throw new Error("Cannot normalize a zero or invalid vector");
  }

  return values.map((value) => value / magnitude);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== DIMENSIONS || b.length !== DIMENSIONS) {
    throw new Error("Vector dimensions do not match");
  }

  return a.reduce(
    (sum, value, index) => sum + value * b[index]!,
    0
  );
}

// -------------------- Query Embedding --------------------

export async function embedQuery(
  ai: GoogleGenAI,
  query: string
): Promise<number[]> {
  if (!query.trim()) {
    throw new Error("Search query cannot be empty");
  }

  const response = await ai.models.embedContent({
    model: MODEL,
    contents: query,
    config: {
      taskType: "RETRIEVAL_QUERY",
      outputDimensionality: DIMENSIONS,
    },
  });

  const values = response.embeddings?.[0]?.values;

  if (!values) {
    throw new Error("Gemini returned no query embedding");
  }

  return normalizeVector(values);
}

// -------------------- Semantic Retrieval --------------------

export function searchKnowledge(
  queryVector: number[],
  chunks: EmbeddedChunk[],
  topK = DEFAULT_TOP_K
): SearchResult[] {
  if (!Number.isInteger(topK) || topK < 0) {
    throw new Error("topK must be a non-negative integer");
  }

  const normalizedQuery = normalizeVector(queryVector);

  if (chunks.length === 0) return [];

  return chunks
    .map((chunk) => ({
      chunk,
      score: cosineSimilarity(
        normalizedQuery,
        normalizeVector(chunk.embedding)
      ),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

// -------------------- Main --------------------

async function main(): Promise<void> {
  const query = process.argv.slice(2).join(" ").trim();

  if (!query) {
    throw new Error(
      'Usage: node scripts/semantic-search.mts "your question"'
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing");
  }

  console.log("Loading embedded knowledge...");

  const rawData = await readFile(EMBEDDINGS_PATH, "utf8");
  const parsedData: unknown = JSON.parse(rawData);

  const embeddingFile = parseEmbeddingFile(parsedData);

  console.log(`Loaded ${embeddingFile.chunkCount} chunks`);

  const ai = new GoogleGenAI({ apiKey });

  console.log("Generating query embedding...");

  const queryVector = await embedQuery(ai, query);

  console.log("Searching knowledge base...");

  const results = searchKnowledge(
    queryVector,
    embeddingFile.chunks
  );

  console.log(`\nQuery: ${query}`);
  console.log(`Results: ${results.length}\n`);

  for (const [index, result] of results.entries()) {
    const { chunk, score } = result;

    console.log(`--- Result ${index + 1} ---`);
    console.log(`Similarity: ${score.toFixed(4)}`);
    console.log(`ID: ${chunk.id}`);
    console.log(`Source: ${chunk.metadata.source ?? "N/A"}`);
    console.log(`Section: ${chunk.metadata.section ?? "N/A"}`);
    console.log(`Project: ${chunk.metadata.project ?? "N/A"}`);
    console.log(`Text:\n${chunk.text}\n`);
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  main().catch((error: unknown) => {
    console.error("\nSemantic search failed:");
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
