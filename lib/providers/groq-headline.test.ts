import { describe, expect, it } from "vitest";
import { parseNumbered } from "./groq-headline";

describe("short-headline batch output", () => {
  it("reads numbered lines in order, tolerating quotes, full stops and gaps", () => {
    const out = parseNumbered(
      'Here you go:\n1. "Fed lets banks use intermediaries for FedNow payments".\n3) CBO publishes monthly budget review\n',
      3,
    );
    expect(out).toEqual([
      "Fed lets banks use intermediaries for FedNow payments",
      null,
      "CBO publishes monthly budget review",
    ]);
  });

  it("ignores numbers outside the batch", () => {
    expect(parseNumbered("7. Something else", 2)).toEqual([null, null]);
  });
});
