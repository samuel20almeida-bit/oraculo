import { describe, expect, it } from "vitest";
import { cueAt, REFERENCES, VSL_ACTS, VSL_DURATION, VSL_TIMELINE } from "@/content/campanha";

describe("VSL — linha do tempo do roteiro aprovado", () => {
  it("sete atos contíguos somando 4:30", () => {
    expect(VSL_ACTS.map((a) => a.numeral)).toEqual(["I", "II", "III", "IV", "V", "VI", "VII"]);
    expect(VSL_ACTS[0].start).toBe(0);
    VSL_ACTS.slice(1).forEach((a, i) => expect(a.start).toBe(VSL_ACTS[i].end));
    expect(VSL_DURATION).toBe(270);
  });
  it("as falas cobrem cada ato sem lacunas nem sobreposição", () => {
    VSL_TIMELINE.slice(1).forEach((c, i) => expect(c.start).toBe(VSL_TIMELINE[i].end));
    VSL_ACTS.forEach((a, i) => {
      const cues = VSL_TIMELINE.filter((c) => c.act === i);
      expect(cues[0].start).toBe(a.start);
      expect(cues.at(-1)!.end).toBe(a.end);
      cues.forEach((c) => expect(c.end).toBeGreaterThan(c.start));
    });
  });
  it("o início de um ato já mostra esse ato (salto entre atos)", () => {
    VSL_ACTS.forEach((a, i) => expect(cueAt(a.start).act).toBe(i));
    expect(cueAt(VSL_DURATION).act).toBe(6);
    expect(cueAt(-1).act).toBe(6); // fora da faixa: última fala, nunca erro
  });
  it("a transição para a ficção e a pista final estão no roteiro", () => {
    expect(VSL_TIMELINE.some((c) => c.visual.kind === "transition" && c.act === 1)).toBe(true);
    expect(VSL_TIMELINE.some((c) => c.visual.kind === "egg" && c.act === 6)).toBe(true);
  });
  it("oito referências numeradas com link", () => {
    expect(REFERENCES.map((r) => r.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    REFERENCES.forEach((r) => expect(r.url).toMatch(/^https:\/\//));
  });
});
