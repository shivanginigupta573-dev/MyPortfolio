
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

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
  generatedAt?: string;
  chunks: KnowledgeChunk[];
};

type IndexedDocument = {
  chunk: KnowledgeChunk;
  termFrequencies: Map<string, number>;
  length: number;
};

type SearchResult = {
  chunk: KnowledgeChunk;
  score: number;
};

const K1 = 1.5;
const B = 0.75;
const DEFAULT_TOP_K = 5;

function tokenize(text: string): string[] {
  const normalized = text.toLowerCase();
  return normalized.match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function buildIndex(chunks: KnowledgeChunk[]): IndexedDocument[] {
  return chunks.map((chunk) => {
    const tokens = tokenize(chunk.text);
    const termFrequencies = new Map<string, number>();

    for (const token of tokens) {
      termFrequencies.set(
        token,
        (termFrequencies.get(token) ?? 0) + 1,
      );
    }

    return {
      chunk,
      termFrequencies,
      length: tokens.length,
    };
  });
}

function calculateDocumentFrequencies(
  documents: IndexedDocument[],
): Map<string, number> {
  const documentFrequencies = new Map<string, number>();

  for (const document of documents) {
    for (const term of document.termFrequencies.keys()) {
      documentFrequencies.set(
        term,
        (documentFrequencies.get(term) ?? 0) + 1,
      );
    }
  }

  return documentFrequencies;
}

function calculateBM25(
  queryTokens: string[],
  document: IndexedDocument,
  documentFrequencies: Map<string, number>,
  totalDocuments: number,
  averageDocumentLength: number,
): number {
  let score = 0;

  for (const term of new Set(queryTokens)) {
    const termFrequency = document.termFrequencies.get(term) ?? 0;

    if (termFrequency === 0) continue;

    const documentFrequency = documentFrequencies.get(term) ?? 0;

    const idf = Math.log(
      1 +
        (totalDocuments - documentFrequency + 0.5) /
          (documentFrequency + 0.5),
    );

    const lengthNormalization =
      K1 *
      (1 -
        B +
        B * (document.length / averageDocumentLength));

    const termScore =
      (idf *
        termFrequency *
        (K1 + 1)) /
      (termFrequency + lengthNormalization);

    score += termScore;
  }

  return score;
}

export function retrieve(
  query: string,
  documents: IndexedDocument[],
  topK = DEFAULT_TOP_K,
): SearchResult[] {
  if (!Number.isInteger(topK) || topK < 0) {
    throw new Error("topK must be a non-negative integer");
  }

  const queryTokens = tokenize(query);

  if (queryTokens.length === 0 || documents.length === 0) {
    return [];
  }

  const documentFrequencies =
    calculateDocumentFrequencies(documents);

  const totalDocuments = documents.length;

  const averageDocumentLength =
    documents.reduce((sum, document) => sum + document.length, 0) /
    totalDocuments;

  if (averageDocumentLength === 0) return [];

  return documents
    .map((document) => ({
      chunk: document.chunk,
      score: calculateBM25(
        queryTokens,
        document,
        documentFrequencies,
        totalDocuments,
        averageDocumentLength,
      ),
    }))
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(0, Math.floor(topK)));
}

async function main(): Promise<void> {
  const query = process.argv.slice(2).join(" ").trim();

  if (!query) {
    console.error(
      'Usage: node scripts/retrieve-knowledge.mts "your search query"',
    );
    process.exitCode = 1;
    return;
  }

  const chunksPath = path.join(
    process.cwd(),
    "data",
    "processed",
    "chunks.json",
  );

  let knowledgeFile: KnowledgeFile;

  try {
    const rawData = await readFile(chunksPath, "utf-8");
    knowledgeFile = JSON.parse(rawData) as KnowledgeFile;
  } catch (error) {
    console.error("Could not load chunks.json:", error);
    process.exitCode = 1;
    return;
  }

  if (!Array.isArray(knowledgeFile.chunks)) {
    console.error("Invalid chunks.json: expected a chunks array.");
    process.exitCode = 1;
    return;
  }

  const documents = buildIndex(knowledgeFile.chunks);
  const results = retrieve(query, documents);

  console.log(`\nQuery: ${query}`);
  console.log(`Total chunks indexed: ${documents.length}`);
  console.log(`Results: ${results.length}\n`);

  if (results.length === 0) {
    console.log("No matching chunks found.");
    return;
  }

  for (const [index, result] of results.entries()) {
    const { chunk, score } = result;

    console.log(`--- Result ${index + 1} ---`);
    console.log(`Score: ${score.toFixed(4)}`);
    console.log(`ID: ${chunk.id}`);
    console.log(`Source: ${chunk.metadata.source}`);
    console.log(`Section: ${chunk.metadata.section}`);
    console.log(`Project: ${chunk.metadata.project ?? "N/A"}`);
    console.log(`Text:\n${chunk.text}\n`);
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  main().catch((error: unknown) => {
    console.error("Retrieval failed:", error);
    process.exitCode = 1;
  });
}
