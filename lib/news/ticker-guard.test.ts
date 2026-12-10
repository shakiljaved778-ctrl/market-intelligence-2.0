import { describe, expect, it } from "vitest";
import { confirmedTickers } from "./ticker-guard";
import { headlineLanguage } from "@/lib/curation/language";

describe("ticker guard (5.4, audit #6)", () => {
  it("drops an ambiguous name without corporate context", () => {
    expect(
      confirmedTickers("Satellites map the Amazon basin's groundwater", ["AMZN"]),
    ).toEqual([]);
    expect(confirmedTickers("Amazon shares rise after AWS deal", ["AMZN"])).toEqual([
      "AMZN",
    ]);
    expect(confirmedTickers("AMZN files 8-K", ["AMZN"])).toEqual(["AMZN"]);
  });
  it("leaves unambiguous names alone", () => {
    expect(confirmedTickers("Nvidia unveils new chip", ["NVDA"])).toEqual(["NVDA"]);
  });
});

describe("headline language (5.6, audit #7)", () => {
  it("catches translated release headlines", () => {
    expect(headlineLanguage("ADGM presenta el 'Global Family Office Programme'")).toBe(
      "spanish",
    );
    expect(headlineLanguage("Siemens präsentiert die neue Plattform")).toBe("german");
    expect(headlineLanguage("TotalEnergies annonce la fermeture")).toBe("french");
  });
  it("passes English headlines", () => {
    for (const h of [
      "ADGM Unveils Global Family Office Programme to Serve Growing Demand",
      "Al Rayyan Target Win Over Al Taawoun to Secure Group Lead",
      "El-Erian says the Fed should cut",
      "Firma Holdings presents results in La Paz",
    ])
      expect(headlineLanguage(h)).toBeNull();
  });
});
