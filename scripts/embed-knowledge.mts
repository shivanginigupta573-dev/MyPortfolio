
import { GoogleGenAI } from "@google/genai";
import {
  mkdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

// -------------------- Configuration --------------------

const MODEL = "gemini-embedding-001";
const DIMENSIONS = 768;

const BATCH_SIZE = 10;
const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 1000;

const INPUT_PATH = path.join(
  process.cwd(),
  "data/processed/chunks.json"
);

const OUTPUT_PATH = path.join(
  process.cwd(),
  "data/processed/embeddings.json"
);

// -------------------- Types --------------------

interface KnowledgeChunk {
  id: string;
  text: string;
  metadata: Record<string, unknown>;
}

interface KnowledgeFile {
  schemaVersion: number;
  sourceCount: number;
  chunkCount: number;
  chunks: KnowledgeChunk[];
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

// -------------------- Input Validation --------------------

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function parseKnowledgeFile(
  value: unknown
): KnowledgeFile {
  if (!isRecord(value) || !Array.isArray(value.chunks)) {
    throw new Error("Invalid chunks.json structure");
  }

  if (
    typeof value.schemaVersion !== "number" ||
    typeof value.sourceCount !== "number" ||
    typeof value.chunkCount !== "number"
  ) {
    throw new Error("Missing knowledge file metadata");
  }

  const chunks = value.chunks.map((item, index) => {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      typeof item.text !== "string" ||
      !item.text.trim() ||
      !isRecord(item.metadata)
    ) {
      throw new Error(`Invalid chunk at index ${index}`);
    }

    return {
      id: item.id,
      text: item.text,
      metadata: item.metadata,
    };
  });

  if (chunks.length !== value.chunkCount) {
    throw new Error(
      `Expected ${value.chunkCount} chunks, found ${chunks.length}`
    );
  }

  const ids = new Set(chunks.map((chunk) => chunk.id));

  if (ids.size !== chunks.length) {
    throw new Error("Duplicate chunk IDs detected");
  }

  return {
    schemaVersion: value.schemaVersion,
    sourceCount: value.sourceCount,
    chunkCount: value.chunkCount,
    chunks,
  };
}

// -------------------- Vector Normalization --------------------

function normalizeVector(values: number[]): number[] {
  if (values.length !== DIMENSIONS) {
    throw new Error(
      `Expected ${DIMENSIONS} dimensions, received ${values.length}`
    );
  }

  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error("Embedding contains invalid numerical values");
  }

  const squaredMagnitude = values.reduce(
    (sum, value) => sum + value * value,
    0
  );

  const magnitude = Math.sqrt(squaredMagnitude);

  if (magnitude === 0) {
    throw new Error("Cannot normalize a zero vector");
  }

  return values.map((value) => value / magnitude);
}

// -------------------- Retry Utilities --------------------

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }

  if ("status" in error && typeof error.status === "number") {
    return error.status;
  }

  if ("code" in error && typeof error.code === "number") {
    return error.code;
  }

  return undefined;
}

function isRetryableError(error: unknown): boolean {
  const status = getErrorStatus(error);

  if (status !== undefined) {
    return status === 429 || status >= 500;
  }

  const message =
    error instanceof Error ? error.message : String(error);

  return /fetch failed|ECONNRESET|ETIMEDOUT|timeout|temporarily unavailable/i.test(
    message
  );
}

// -------------------- Embedding Generation --------------------

async function embedBatch(
  ai: GoogleGenAI,
  batch: KnowledgeChunk[],
  firstChunkNumber: number
): Promise<number[][]> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await ai.models.embedContent({
        model: MODEL,

        // Multiple texts are embedded in one API request.
        contents: batch.map((chunk) => chunk.text),

        config: {
          taskType: "RETRIEVAL_DOCUMENT",
          outputDimensionality: DIMENSIONS,
        },
      });

      const embeddings = response.embeddings;

      if (!embeddings || embeddings.length !== batch.length) {
        throw new Error(
          "Gemini returned an unexpected number of embeddings"
        );
      }

      return embeddings.map((result, index) => {
        const values = result.values;

        if (!values) {
          throw new Error(
            `Missing embedding for chunk ${batch[index]!.id}`
          );
        }

        return normalizeVector(values);
      });
    } catch (error) {
      if (
        attempt === MAX_ATTEMPTS ||
        !isRetryableError(error)
      ) {
        const message =
          error instanceof Error ? error.message : String(error);

        throw new Error(
          `Embedding batch starting at chunk ${firstChunkNumber} failed: ${message}`,
          { cause: error }
        );
      }

      const delay = BASE_DELAY_MS * 2 ** (attempt - 1);

      console.warn(
        `Temporary API failure. Retrying in ${delay} ms (attempt ${attempt + 1}/${MAX_ATTEMPTS})`
      );

      await sleep(delay);
    }
  }

  throw new Error("Unexpected embedding retry failure");
}

// -------------------- Safe File Writing --------------------

async function writeJsonAtomically(
  filePath: string,
  data: unknown
): Promise<void> {
  const directory = path.dirname(filePath);

  await mkdir(directory, { recursive: true });

  // Temporary file stays in the same directory as the final file.
  const temporaryPath =
    `${filePath}.${process.pid}.${Date.now()}.tmp`;

  try {
    const json = JSON.stringify(data, null, 2) + "\n";

    await writeFile(temporaryPath, json, {
      encoding: "utf8",
      flag: "wx",
    });

    // Replace the output only after the complete file is written.
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true }).catch(() => {});
    throw error;
  }
}

// -------------------- Main Pipeline --------------------

async function main(): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing");
  }

  console.log("Reading knowledge chunks...");

  const rawContent = await readFile(INPUT_PATH, "utf8");

  const parsedContent: unknown = JSON.parse(rawContent);

  const knowledge = parseKnowledgeFile(parsedContent);

  if (knowledge.chunks.length === 0) {
    throw new Error("No knowledge chunks found");
  }

  console.log(`Found ${knowledge.chunkCount} chunks`);
  console.log(`Embedding model: ${MODEL}`);
  console.log(`Dimensions: ${DIMENSIONS}`);

  const ai = new GoogleGenAI({ apiKey });

  const embeddedChunks: EmbeddedChunk[] = [];

  for (
    let start = 0;
    start < knowledge.chunks.length;
    start += BATCH_SIZE
  ) {
    const batch = knowledge.chunks.slice(
      start,
      start + BATCH_SIZE
    );

    const vectors = await embedBatch(
      ai,
      batch,
      start + 1
    );

    // SDK returns results in the same order as the input texts.
    batch.forEach((chunk, index) => {
      embeddedChunks.push({
        ...chunk,
        embedding: vectors[index]!,
      });
    });

    console.log(
      `Embedded ${embeddedChunks.length}/${knowledge.chunkCount} chunks`
    );
  }

  if (embeddedChunks.length !== knowledge.chunkCount) {
    throw new Error("Embedding count does not match source chunk count");
  }

  const output: EmbeddingFile = {
    schemaVersion: 1,
    model: MODEL,
    dimensions: DIMENSIONS,
    taskType: "RETRIEVAL_DOCUMENT",
    sourceChunkFile: "data/processed/chunks.json",
    sourceSchemaVersion: knowledge.schemaVersion,
    chunkCount: embeddedChunks.length,
    chunks: embeddedChunks,
  };

  await writeJsonAtomically(OUTPUT_PATH, output);

  console.log("\nEmbedding pipeline completed successfully");
  console.log(`Source chunks: ${knowledge.chunkCount}`);
  console.log(`Embedded chunks: ${embeddedChunks.length}`);
  console.log(`Vector dimensions: ${DIMENSIONS}`);
  console.log("Output: data/processed/embeddings.json");
}

main().catch((error: unknown) => {
  console.error("\nEmbedding pipeline failed:");
  console.error(
    error instanceof Error ? error.message : String(error)
  );

  process.exitCode = 1;
});
