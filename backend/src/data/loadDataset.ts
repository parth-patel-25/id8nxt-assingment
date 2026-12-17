import { readFileSync } from "node:fs";
import { processUsageData } from "../services/usageService.js";
import type { ProcessedDataset } from "../types/usage.js";

const DATASET_URL = new URL("../../data/service-usage.json", import.meta.url);

let cachedDataset: ProcessedDataset | null = null;

/**
 * Loads and processes the bundled dataset once, then reuses the result.
 * Throws if the file is missing, unreadable, malformed JSON or not an array.
 */
export function loadDataset(): ProcessedDataset {
  if (cachedDataset) return cachedDataset;

  const raw = readFileSync(DATASET_URL, "utf8");
  const parsed: unknown = JSON.parse(raw);
  cachedDataset = processUsageData(parsed);
  return cachedDataset;
}
