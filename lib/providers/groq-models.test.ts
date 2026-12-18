import { describe, expect, it } from "vitest";
import { withLiveModels } from "./groq";

const LISTED = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
];

describe("live Groq model list (retired models, 2026-12-02)", () => {
  it("drops retired listed models and adds other available chat models", () => {
    const live = [
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
      "meta-llama/llama-4-scout-17b-16e-instruct",
      "qwen/qwen3-32b",
      "whisper-large-v3",
      "meta-llama/llama-guard-4-12b",
      "allam-2-7b",
    ];
    expect(withLiveModels(LISTED, live)).toEqual([
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
      "meta-llama/llama-4-scout-17b-16e-instruct",
      "qwen/qwen3-32b",
    ]);
  });

  it("keeps the listed models when the live list is unknown or unusable", () => {
    expect(withLiveModels(LISTED, null)).toEqual(LISTED);
    expect(withLiveModels(LISTED, [])).toEqual(LISTED);
    expect(withLiveModels(LISTED, ["whisper-large-v3"])).toEqual(LISTED);
  });
});
