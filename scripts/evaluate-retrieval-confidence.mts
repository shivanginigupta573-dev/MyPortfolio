import { GoogleGenAI } from "@google/genai";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  embedQuery,
  parseEmbeddingFile,
  searchKnowledge,
} from "./semantic-search.mts";

type RelevantSection = {
  source: string;
  section: string;
};

type ConfidenceCase = {
  query: string;
  answerable: boolean;
  relevantSections: RelevantSection[];
};

const ROOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const DATA_DIR = path.join(ROOT_DIR, "data", "processed");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCases(value: unknown): ConfidenceCase[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("Confidence evaluation data must be a non-empty array");
  }

  return value.map((item, index) => {
    if (
      !isRecord(item) ||
      typeof item.query !== "string" ||
      !item.query.trim() ||
      typeof item.answerable !== "boolean" ||
      !Array.isArray(item.relevantSections)
    ) {
      throw new Error(`Invalid confidence case at index ${index}`);
    }

    const relevantSections = item.relevantSections.map((entry) => {
      if (
        !isRecord(entry) ||
        typeof entry.source !== "string" ||
        typeof entry.section !== "string"
      ) {
        throw new Error(`Invalid relevant section at index ${index}`);
      }

      return {
        source: entry.source,
        section: entry.section,
      };
    });

    if (item.answerable && relevantSections.length === 0) {
      throw new Error(`Answerable case ${index} has no relevant section`);
    }

    if (!item.answerable && relevantSections.length !== 0) {
      throw new Error(`Unanswerable case ${index} must have no relevant section`);
    }

    return {
      query: item.query,
      answerable: item.answerable,
      relevantSections,
    };
  });
}

async function loadJson(fileName: string): Promise<unknown> {
  const raw = await readFile(path.join(DATA_DIR, fileName), "utf8");
  return JSON.parse(raw) as unknown;
}

async function main(): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing");
  }

  const cases = parseCases(
    await loadJson("retrieval-confidence-evaluation.json")
  );
  const embeddingFile = parseEmbeddingFile(
    await loadJson("embeddings.json")
  );
  const ai = new GoogleGenAI({ apiKey });
  const embeddedPairs = new Set(
    embeddingFile.chunks.map(
      (chunk) =>
        `${chunk.metadata.source}\u0000${chunk.metadata.section}`
    )
  );

  for (const [caseIndex, testCase] of cases.entries()) {
    for (const relevantSection of testCase.relevantSections) {
      const pair =
        `${relevantSection.source}\u0000${relevantSection.section}`;
      if (!embeddedPairs.has(pair)) {
        throw new Error(
          `Unknown relevant source-section pair in case ${caseIndex}: ${relevantSection.source} / ${relevantSection.section}`
        );
      }
    }
  }

  const scores: Array<{
    answerable: boolean;
    topScore: number;
    topTwoGap: number;
    averageTopFive: number;
    hitAtFive: boolean;
  }> = [];
  let answerableHitCount = 0;
  let answerableCount = 0;

  for (const testCase of cases) {
    const queryVector = await embedQuery(ai, testCase.query);
    const results = searchKnowledge(
      queryVector,
      embeddingFile.chunks,
      5
    );
    const topScores = results.map((result) => result.score);
    const topScore = topScores[0] ?? -1;
    const topTwoGap =
      topScores.length > 1 ? topScore - (topScores[1] ?? -1) : 0;
    const averageTopFive =
      topScores.length > 0
        ? topScores.reduce((sum, score) => sum + score, 0) /
          topScores.length
        : -1;
    const hitAtFive =
      testCase.answerable &&
      results.some((result) =>
        testCase.relevantSections.some(
          (relevant) =>
            result.chunk.metadata.source === relevant.source &&
            result.chunk.metadata.section === relevant.section
        )
      );

    if (testCase.answerable) {
      answerableCount++;
      if (hitAtFive) answerableHitCount++;
    }

    scores.push({
      answerable: testCase.answerable,
      topScore,
      topTwoGap,
      averageTopFive,
      hitAtFive,
    });

    console.log(
      `${testCase.answerable ? "ANSWERABLE" : "UNANSWERABLE"} | retrieval-hit@5=${hitAtFive ? "yes" : "no"} | top=${topScore.toFixed(4)} | gap=${topTwoGap.toFixed(4)} | avg5=${averageTopFive.toFixed(4)} | ${testCase.query}`
    );
  }

  const answerableHitRate =
    answerableCount === 0 ? 0 : answerableHitCount / answerableCount;

  console.log(
    `\nAnswerable retrieval Hit@5: ${answerableHitCount}/${answerableCount} (${answerableHitRate.toFixed(3)})`
  );
  console.log(
    "\nExploratory top-score threshold metrics (not for production use):"
  );

  const candidates = [...new Set([
    -1,
    ...scores.map((entry) => entry.topScore),
  ])].sort((a, b) => a - b);

  let best:
    | {
        threshold: number;
        precision: number;
        recall: number;
        f1: number;
      }
    | null = null;

  console.log("\nTop-score thresholds:");
  for (const threshold of candidates) {
    let truePositive = 0;
    let falsePositive = 0;
    let falseNegative = 0;

    for (const entry of scores) {
      const accepted = entry.topScore >= threshold;
      if (accepted && entry.answerable) truePositive++;
      if (accepted && !entry.answerable) falsePositive++;
      if (!accepted && entry.answerable) falseNegative++;
    }

    const precision =
      truePositive + falsePositive === 0
        ? 0
        : truePositive / (truePositive + falsePositive);
    const recall =
      truePositive + falseNegative === 0
        ? 0
        : truePositive / (truePositive + falseNegative);
    const f1 =
      precision + recall === 0
        ? 0
        : (2 * precision * recall) / (precision + recall);
    const falseAcceptance =
      falsePositive /
      Math.max(
        1,
        scores.filter((entry) => !entry.answerable).length
      );
    const falseRejection =
      falseNegative /
      Math.max(
        1,
        scores.filter((entry) => entry.answerable).length
      );

    console.log(
      `threshold=${threshold.toFixed(4)} | precision=${precision.toFixed(3)} | recall=${recall.toFixed(3)} | F1=${f1.toFixed(3)} | FAR=${falseAcceptance.toFixed(3)} | FRR=${falseRejection.toFixed(3)}`
    );

    if (!best || f1 > best.f1) {
      best = { threshold, precision, recall, f1 };
    }
  }

  console.log(
    `\nBest candidate by F1: ${
      best
        ? `threshold=${best.threshold.toFixed(4)}, precision=${best.precision.toFixed(3)}, recall=${best.recall.toFixed(3)}, F1=${best.f1.toFixed(3)}`
        : "none"
    }`
  );
  console.log(
    "Dataset limitation: thresholds on this small test set are exploratory and should not be presented as production-calibrated."
  );
}

main().catch((error: unknown) => {
  console.error(
    "\nRetrieval confidence evaluation failed:",
    error instanceof Error ? error.message : "Unknown error"
  );
  process.exitCode = 1;
});
