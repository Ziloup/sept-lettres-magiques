import { describe, expect, it } from "vitest";
import { parseDefinitions } from "@/lib/definitions";

describe("definition parsing", () => {
  it("reads English numbered definitions", () => {
    const extract = `== English ==\n=== Noun ===\n# A round fruit.\n# A tree that bears it.\n== French ==\n=== Nom ===\n# Une pomme.`;
    expect(parseDefinitions(extract, "en")).toEqual(["A round fruit.", "A tree that bears it."]);
  });

  it("reads French definition paragraphs", () => {
    const extract = `== Français ==\n=== Étymologie ===\nDu latin pomum.\n=== Nom commun ===\n(Botanique) Fruit du pommier, de forme ronde et à la chair ferme.\nLa pomme est un fruit charnu contenant des pépins.`;
    expect(parseDefinitions(extract, "fr")).toEqual([
      "(Botanique) Fruit du pommier, de forme ronde et à la chair ferme.",
      "La pomme est un fruit charnu contenant des pépins.",
    ]);
  });

  it("reads German numbered meanings", () => {
    const extract = `== Haus (Deutsch) ==\n=== Substantiv, n ===\nBedeutungen:\n[1] zu einem bestimmten Zweck erbautes Gebäude\n[2] zum Wohnen dienendes und genutztes Gebäude`;
    expect(parseDefinitions(extract, "de")).toEqual([
      "zu einem bestimmten Zweck erbautes Gebäude",
      "zum Wohnen dienendes und genutztes Gebäude",
    ]);
  });
});
