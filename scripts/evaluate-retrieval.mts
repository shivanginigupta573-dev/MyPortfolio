import { GoogleGenAI } from "@google/genai";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import {
  buildIndex,
  retrieve,
} from "./retrieve-knowledge.mts";
import {
  embedQuery,
  parseEmbeddingFile,
  searchKnowledge,
} from "./semantic-search.mts";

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

type KnowledgeFile = {
  schemaVersion: number;
  sourceCount: number;
  chunkCount: number;
  chunks: KnowledgeChunk[];
};

type RelevantSection = {
  source: string;
  section: string;
};

type EvaluationCase = {
  query: string;
  relevantSections: RelevantSection[];
};

const ROOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const DATA_DIR = path.join(ROOT_DIR, "data", "processed");
const TOP_K = 5;

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function parseKnowledgeFile(value: unknown): KnowledgeFile {
  if (
    !isRecord(value) ||
    value.schemaVersion !== 1 ||
    !isInteger(value.sourceCount) ||
    value.sourceCount < 0 ||
    !isInteger(value.chunkCount) ||
    value.chunkCount < 1 ||
    !Array.isArray(value.chunks)
  ) {
    throw new Error("Invalid chunks.json structure or metadata");
  }

  const chunks = value.chunks.map((item, index): KnowledgeChunk => {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      !item.id.trim() ||
      typeof item.text !== "string" ||
      !item.text.trim() ||
      !isRecord(item.metadata)
    ) {
      throw new Error(`Invalid chunk at index ${index}`);
    }

    const metadata = item.metadata;
    if (
      typeof metadata.source !== "string" ||
      !metadata.source.trim() ||
      typeof metadata.section !== "string" ||
      !metadata.section.trim() ||
      !Array.isArray(metadata.headingPath) ||
      !metadata.headingPath.every(
        (heading): heading is string => typeof heading === "string"
      ) ||
      (metadata.project !== null && typeof metadata.project !== "string") ||
      !isInteger(metadata.chunkIndex) ||
      (metadata.topic !== null && typeof metadata.topic !== "string") ||
      (metadata.route !== null && typeof metadata.route !== "string") ||
      !Array.isArray(metadata.sourceReferences) ||
      !metadata.sourceReferences.every(
        (reference): reference is string => typeof reference === "string"
      )
    ) {
      throw new Error(`Invalid metadata at chunk index ${index}`);
    }

    return {
      id: item.id,
      text: item.text,
      metadata: {
        source: metadata.source,
        section: metadata.section,
        headingPath: metadata.headingPath,
        project: metadata.project,
        chunkIndex: metadata.chunkIndex,
        topic: metadata.topic,
        route: metadata.route,
        sourceReferences: metadata.sourceReferences,
      },
    };
  });

  if (chunks.length !== value.chunkCount) {
    throw new Error(
      `chunks.json declares ${value.chunkCount} chunks but contains ${chunks.length}`
    );
  }

  if (new Set(chunks.map((chunk) => chunk.id)).size !== chunks.length) {
    throw new Error("Duplicate chunk IDs detected in chunks.json");
  }

  return {
    schemaVersion: value.schemaVersion,
    sourceCount: value.sourceCount,
    chunkCount: value.chunkCount,
    chunks,
  };
}

function parseEvaluationData(value: unknown): EvaluationCase[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("Evaluation data must be a non-empty array");
  }

  return value.map((item, index): EvaluationCase => {
    if (
      !isRecord(item) ||
      typeof item.query !== "string" ||
      !item.query.trim() ||
      !Array.isArray(item.relevantSections) ||
      item.relevantSections.length === 0
    ) {
      throw new Error(`Invalid evaluation case at index ${index}`);
    }

    const relevantSections = item.relevantSections.map(
      (entry, sectionIndex): RelevantSection => {
        if (
          !isRecord(entry) ||
          typeof entry.source !== "string" ||
          !entry.source.trim() ||
          typeof entry.section !== "string" ||
          !entry.section.trim()
        ) {
          throw new Error(
            `Invalid relevant section at evaluation case ${index}, index ${sectionIndex}`
          );
        }

        return {
          source: entry.source,
          section: entry.section,
        };
      }
    );

    return {
      query: item.query,
      relevantSections,
    };
  });
}

function validateEmbeddingConsistency(
  knowledge: KnowledgeFile,
  embeddingFile: ReturnType<typeof parseEmbeddingFile>
): void {
  if (
    embeddingFile.sourceChunkFile !== "data/processed/chunks.json" ||
    embeddingFile.sourceSchemaVersion !== knowledge.schemaVersion ||
    embeddingFile.chunkCount !== knowledge.chunkCount
  ) {
    throw new Error("embeddings.json does not match chunks.json metadata");
  }

  const chunksById = new Map(
    knowledge.chunks.map((chunk) => [chunk.id, chunk])
  );

  for (const embeddedChunk of embeddingFile.chunks) {
    const chunk = chunksById.get(embeddedChunk.id);

    if (
      !chunk ||
      chunk.text !== embeddedChunk.text ||
      !isDeepStrictEqual(chunk.metadata, embeddedChunk.metadata)
    ) {
      throw new Error(
        `Embedding data does not match source chunk ${embeddedChunk.id}`
      );
    }

    chunksById.delete(embeddedChunk.id);
  }

  if (chunksById.size > 0) {
    throw new Error("embeddings.json is missing source chunks");
  }
}

function isRelevant(
  chunk: { metadata: Pick<KnowledgeChunk["metadata"], "source" | "section"> },
  acceptedSections: RelevantSection[]
): boolean {
  return acceptedSections.some(
    (accepted) =>
      chunk.metadata.source === accepted.source &&
      chunk.metadata.section === accepted.section
  );
}

function firstRelevantRank<
  T extends {
    chunk: { metadata: Pick<KnowledgeChunk["metadata"], "source" | "section"> };
  }
>(
  results: T[],
  acceptedSections: RelevantSection[]
): number | null {
  const index = results.findIndex((result) =>
    isRelevant(result.chunk, acceptedSections)
  );

  return index < 0 ? null : index + 1;
}

function reciprocalRank(rank: number | null): number {
  return rank === null ? 0 : 1 / rank;
}

async function loadJson(filePath: string): Promise<unknown> {
  const rawData = await readFile(filePath, "utf8");

  try {
    return JSON.parse(rawData) as unknown;
  } catch (error) {
    throw new Error(`Invalid JSON in ${path.basename(filePath)}`, {
      cause: error,
    });
  }
}

async function main(): Promise<void> {
  const [rawEvaluation, rawKnowledge, rawEmbeddings] = await Promise.all([
    loadJson(path.join(DATA_DIR, "retrieval-evaluation.json")),
    loadJson(path.join(DATA_DIR, "chunks.json")),
    loadJson(path.join(DATA_DIR, "embeddings.json")),
  ]);

  const evaluationCases = parseEvaluationData(rawEvaluation);
  const knowledge = parseKnowledgeFile(rawKnowledge);
  const embeddingFile = parseEmbeddingFile(rawEmbeddings);

  validateEmbeddingConsistency(knowledge, embeddingFile);

  const availableSections = new Set(
    knowledge.chunks.map(
      (chunk) => `${chunk.metadata.source}\0${chunk.metadata.section}`
    )
  );

  for (const [index, evaluationCase] of evaluationCases.entries()) {
    for (const relevantSection of evaluationCase.relevantSections) {
      if (
        !availableSections.has(
          `${relevantSection.source}\0${relevantSection.section}`
        )
      ) {
        throw new Error(
          `Unknown relevant section in evaluation case ${index}: ${relevantSection.source} / ${relevantSection.section}`
        );
      }
    }
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing");
  }

  const bm25Index = buildIndex(knowledge.chunks);
  const ai = new GoogleGenAI({ apiKey });
  const metrics = {
    bm25: { hits: 0, reciprocalRankTotal: 0 },
    semantic: { hits: 0, reciprocalRankTotal: 0 },
  };

  console.log(`Evaluating ${evaluationCases.length} queries (Hit@${TOP_K})\n`);

  for (const [index, evaluationCase] of evaluationCases.entries()) {
    const bm25Results = retrieve(
      evaluationCase.query,
      bm25Index,
      knowledge.chunkCount
    );
    const queryVector = await embedQuery(ai, evaluationCase.query);
    const semanticResults = searchKnowledge(
      queryVector,
      embeddingFile.chunks,
      knowledge.chunkCount
    );

    const bm25Rank = firstRelevantRank(
      bm25Results,
      evaluationCase.relevantSections
    );
    const semanticRank = firstRelevantRank(
      semanticResults,
      evaluationCase.relevantSections
    );
    const bm25Hit = bm25Rank !== null && bm25Rank <= TOP_K;
    const semanticHit = semanticRank !== null && semanticRank <= TOP_K;

    metrics.bm25.hits += Number(bm25Hit);
    metrics.bm25.reciprocalRankTotal += reciprocalRank(bm25Rank);
    metrics.semantic.hits += Number(semanticHit);
    metrics.semantic.reciprocalRankTotal += reciprocalRank(semanticRank);

    console.log(`${index + 1}. ${evaluationCase.query}`);
    console.log(
      `   BM25: first relevant rank ${bm25Rank ?? "not found"}; Hit@${TOP_K} ${bm25Hit ? 1 : 0}; RR ${reciprocalRank(bm25Rank).toFixed(3)}`
    );
    console.log(
      `   Semantic: first relevant rank ${semanticRank ?? "not found"}; Hit@${TOP_K} ${semanticHit ? 1 : 0}; RR ${reciprocalRank(semanticRank).toFixed(3)}`
    );
  }

  const caseCount = evaluationCases.length;
  console.log("\nSummary");
  console.log(
    `BM25      Hit@${TOP_K}: ${(metrics.bm25.hits / caseCount).toFixed(3)}; MRR: ${(metrics.bm25.reciprocalRankTotal / caseCount).toFixed(3)}`
  );
  console.log(
    `Semantic  Hit@${TOP_K}: ${(metrics.semantic.hits / caseCount).toFixed(3)}; MRR: ${(metrics.semantic.reciprocalRankTotal / caseCount).toFixed(3)}`
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  main().catch((error: unknown) => {
    console.error("\nRetrieval evaluation failed:");
    const message = error instanceof Error ? error.message : String(error);
    const apiKey = process.env.GEMINI_API_KEY;
    console.error(
      apiKey ? message.split(apiKey).join("[REDACTED]") : message
    );
    process.exitCode = 1;
  });
}
