import { describe, it, expect } from "vitest";
import { POSICOES, PRINCIPAIS, ADICIONAIS, DESTAQUE, fotosFaltando, statusFotos, progressoFotos, progressoPrincipais, progressoAdicionais, adicionaisAtivas } from "@/lib/fotos";
const com = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, "foto"]));

describe("fotos principais e adicionais", () => {
  it("principais: 4 diagonais, chassi, chassi nos vidros e as duas placas", () => {
    expect(PRINCIPAIS).toEqual(["diagonal-fe", "diagonal-fd", "diagonal-te", "diagonal-td", "chassi", "chassi-vidro"]);
    expect(ADICIONAIS).toContain("placa-dianteira");
    expect(ADICIONAIS).toContain("placa-traseira");
    expect(fotosFaltando({}).map((p) => p.key)).toEqual(PRINCIPAIS);
  });
  it("nenhuma posição aparece nos dois grupos", () => {
    expect(ADICIONAIS.some((k) => PRINCIPAIS.includes(k))).toBe(false);
    expect(ADICIONAIS.length + PRINCIPAIS.length + DESTAQUE.length).toBe(POSICOES.length);
  });
  it("a foto da placa em destaque não altera a porcentagem", () => {
    expect(DESTAQUE).toEqual(["placa"]);
    expect(progressoFotos(com(["placa"]))).toBe(0);
    expect(statusFotos(com(["placa"]))).toBe("Aguardando fotos");
    expect(statusFotos(com([...PRINCIPAIS, "placa"]))).toBe("Concluída");
    expect(progressoFotos(com([...PRINCIPAIS, "placa"]))).toBe(100);
  });
  it("principais completas valem 100%", () => {
    expect(progressoPrincipais(com(PRINCIPAIS))).toBe(100);
    expect(progressoFotos(com(PRINCIPAIS))).toBe(100);
  });
  it("adicionais continuam de 100% até 200%", () => {
    expect(progressoAdicionais(com(ADICIONAIS))).toBe(100);
    expect(progressoFotos(com([...PRINCIPAIS, ...ADICIONAIS]))).toBe(200);
  });
  it("conclui com as principais e só soma adicionais depois delas", () => {
    expect(statusFotos(com(PRINCIPAIS))).toBe("Concluída");
    expect(statusFotos(com(ADICIONAIS))).toBe("Em andamento");
    expect(progressoFotos(com(ADICIONAIS))).toBe(0);
    expect(progressoFotos(com([...PRINCIPAIS, ADICIONAIS[0]!]))).toBeGreaterThan(100);
  });
  it("modelos adicionais removidos saem da porcentagem", () => {
    const ficam = ADICIONAIS.slice(0, 4);
    const ocultas = ADICIONAIS.slice(4);
    expect(adicionaisAtivas({}, ocultas)).toEqual(ficam);
    expect(progressoAdicionais(com(ficam.slice(0, 2)), ocultas)).toBe(50);
    expect(progressoFotos(com([...PRINCIPAIS, ...ficam]), ocultas)).toBe(200);
  });
  it("modelo removido que já tem foto continua contando", () => {
    const ocultas = [...ADICIONAIS];
    expect(adicionaisAtivas(com([ADICIONAIS[0]!]), ocultas)).toEqual([ADICIONAIS[0]]);
    expect(progressoAdicionais({}, ocultas)).toBe(0);
  });
});
