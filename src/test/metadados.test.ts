import { describe, it, expect } from "vitest";
import { horarios, paraGms } from "@/lib/metadados";
const seg = (h: string) => { const [, t] = h.split(" "); const [a, b, c] = (t ?? "").split(":").map(Number); return (a ?? 0) * 3600 + (b ?? 0) * 60 + (c ?? 0); };
describe("metadados", () => {
  it("primeira foto recebe a data e hora informadas", () => { expect(horarios("2026-12-11T09:30", 1)[0]).toBe("2026:12:11 09:30:00"); });
  it("cada foto seguinte fica entre 30 s e 2 min depois da anterior", () => {
    for (const r of [0, 0.5, 0.9999]) { const h = horarios("2026-12-11T09:30", 5, () => r); for (let i = 1; i < h.length; i++) { const d = seg(h[i] ?? "") - seg(h[i - 1] ?? ""); expect(d).toBeGreaterThanOrEqual(30); expect(d).toBeLessThanOrEqual(120); } }
  });
  it("converte coordenada para graus, minutos e segundos", () => { expect(paraGms(-15.5)).toEqual([[15, 1], [30, 1], [0, 100]]); });
});
