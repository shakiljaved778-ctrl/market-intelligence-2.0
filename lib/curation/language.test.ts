import { describe, expect, it } from "vitest";
import { isEnglish, nonEnglishLanguage } from "./language";

describe("English only (owner decision, 2026-12-02)", () => {
  it("drops the translated copies seen live on 2026-12-02 (PR Newswire)", () => {
    expect(
      nonEnglishLanguage(
        "Silnexa Medical запускает независимую биохирургическую компанию, основанную на TachoSil®",
      ),
    ).toBe("non-Latin script");
    expect(
      nonEnglishLanguage(
        "Silnexa Medical startet als unabhängiges Unternehmen für Biochirurgie, das auf TachoSil® aufbaut",
      ),
    ).toBe("german");
    expect(
      nonEnglishLanguage(
        "Silnexa Medical se lanza como empresa independiente de biocirugía centrada en TachoSil®",
      ),
    ).toBe("spanish");
    expect(
      nonEnglishLanguage(
        "VinFast anuncia la adquisición de una planta de fabricación en México a Mercedes-Benz y Nissan",
      ),
    ).toBe("spanish");
  });

  it("drops other scripts and languages", () => {
    expect(isEnglish("قطر تعلن عن ميزانية جديدة")).toBe(false);
    expect(isEnglish("腾讯发布第三季度财报")).toBe(false);
    expect(isEnglish("La société annonce une nouvelle acquisition pour 2026")).toBe(
      false,
    );
    expect(isEnglish("A empresa anuncia uma nova aquisição com o banco")).toBe(false);
  });

  it("keeps English, including foreign names and words English shares", () => {
    for (const t of [
      "Silnexa Medical launches as an independent biosurgery company built on TachoSil®",
      "Banco de España raises its growth forecast for the year",
      "La Liga clubs agree new broadcasting deal with DAZN",
      "ECB's de Guindos says inflation risks are balanced",
      "Die-casting maker Ryobi posts record profit",
      "Société Générale shares rise after results beat estimates",
      "Qatar Airways and Mercedes-Benz sign partnership",
      "S&P 500 hits record as Nvidia rallies",
      "Al Sadd beat Al Rayyan in Qatar Stars League",
      "Sheikh Mohammed bin Abdulrahman Al Thani opens Doha forum",
      "Siemens SE and Amazon.com sign cloud deal",
      "Banco do Brasil profit rises 12% per share",
      "Van Eck launches Gulf equity ETF",
      "El-Erian says markets misread the Fed",
      "RBI to conduct Overnight Variable Rate Repo (VRR) auction under LAF on November 26, 2026",
      "Sparks catching and damp squibs – where could we be really wrong? - speech by Sarah Breeden",
    ])
      expect(isEnglish(t), t).toBe(true);
  });

  it("an English headline with a summary is judged on both", () => {
    expect(
      isEnglish("Silnexa Medical", "запускает независимую биохирургическую компанию"),
    ).toBe(false);
    expect(isEnglish("AAPL")).toBe(true);
  });
});
