import { describe, expect, it } from "vitest";
import { pickTarget, revealOrder, standings, targetKey, targets, tierName } from "@/core/noite";

const bet = (modalityId: string, drawDate: string, ...game: number[]) => ({ modalityId, drawDate, game: [game] });

describe("Noite do Sorteio", () => {
  it("agrupa os jogos por sorteio e abre o próximo; sem próximo, o mais recente", () => {
    const all = targets([bet("mega-sena", "2026-12-31", 1, 2, 3, 4, 5, 6), bet("quina", "2026-12-10", 1, 2, 3, 4, 5), bet("mega-sena", "2026-12-31", 7, 8, 9, 10, 11, 12), bet("federal", "2026-12-12", 1)],
      (id) => id !== "federal");
    expect(all.map(targetKey)).toEqual(["quina_2026-12-10", "mega-sena_2026-12-31"]);
    expect(all[1].games).toHaveLength(2);
    expect(targetKey(pickTarget(all, "2026-12-05")!)).toBe("quina_2026-12-10");
    expect(targetKey(pickTarget(all, "2026-12-11")!)).toBe("mega-sena_2026-12-31");
    expect(targetKey(pickTarget(all, "2027-01-02")!)).toBe("mega-sena_2026-12-31");
    expect(targetKey(pickTarget(all, "2026-12-05", "mega-sena_2026-12-31")!)).toBe("mega-sena_2026-12-31");
    expect(pickTarget([], "2026-12-05")).toBeNull();
  });

  it("a ordem de entrada é fixa por concurso e não perde dezena", () => {
    const drawn = [4, 11, 23, 37, 48, 59];
    const a = revealOrder(drawn, 2954);
    expect(a).toEqual(revealOrder(drawn, 2954));
    expect([...a].sort((x, y) => x - y)).toEqual(drawn);
    expect(drawn).toEqual([4, 11, 23, 37, 48, 59]);
  });

  it("mostra acertos, faixa e quanto falta enquanto ainda dá", () => {
    const games = [[1, 2, 3, 4, 5, 6], [1, 2, 10, 11, 12, 13], [20, 21, 22, 23, 24, 25]];
    const t3 = standings(games, [1, 2, 3], 6, "mega-sena", 4);
    expect(t3.map((g) => [g.index, g.hits, g.missing])).toEqual([[0, 3, 1], [1, 2, 2], [2, 0, null]]);
    const end = standings(games, [1, 2, 3, 4, 40, 41], 6, "mega-sena", 4);
    expect([end[0].tier, end[0].missing, end[1].missing]).toEqual(["quadra", null, null]);
    expect([tierName("quina", 2), tierName("lotofacil", 11), tierName("mega-sena", 3)]).toEqual(["duque", "11 acertos", null]);
  });
});
