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

  it("skips non-definition sections in French", () => {
    const extract = `== Français ==\n=== Étymologie ===\nDu latin.\n=== Prononciation ===\n[maɛ̃]\n=== Nom commun ===\nUn bâtiment destiné à servir d'habitation.\n=== Synonymes ===\nDemeure, logement.`;
    const result = parseDefinitions(extract, "fr");
    expect(result).toContain("Un bâtiment destiné à servir d'habitation.");
    expect(result.some((d) => d.includes("Du latin"))).toBe(false);
    expect(result.some((d) => d.includes("[maɛ̃]"))).toBe(false);
    expect(result.some((d) => d.includes("Demeure"))).toBe(false);
  });

  it("handles short definitions (>= 20 chars)", () => {
    const extract = `== Français ==\n=== Nom commun ===\nPetit arbre fruitier.\nUn autre sens assez long pour être valide.`;
    const result = parseDefinitions(extract, "fr");
    expect(result).toContain("Petit arbre fruitier.");
    expect(result).toContain("Un autre sens assez long pour être valide.");
  });

  it("filters out etymology and pronunciation lines", () => {
    const extract = `== Français ==\n=== Étymologie ===\nDu latin casa.\n=== Prononciation ===\n[mɛzɔ̃]\n=== Nom commun ===\nHabitation humaine.`;
    const result = parseDefinitions(extract, "fr");
    expect(result).toEqual(["Habitation humaine."]);
  });

  it("returns empty array when no definitions found", () => {
    const extract = `== Français ==\n=== Étymologie ===\nDu latin.\n=== Prononciation ===\n[test]\n`;
    expect(parseDefinitions(extract, "fr")).toEqual([]);
  });
});
