import { describe, expect, it } from "vitest";
import { decimalParaMascara, formatarMoeda, mascaraMoeda, moedaParaDecimal } from "@/lib/moeda";

describe("valores em reais (FIPE e venda)", () => {
  it("formata enquanto digita, com centavos", () => {
    expect(mascaraMoeda("8500000")).toBe("85.000,00");
    expect(mascaraMoeda("5")).toBe("0,05");
    expect(mascaraMoeda("abc")).toBe("");
  });
  it("envia ao servidor em formato decimal", () => {
    expect(moedaParaDecimal("85.000,00")).toBe("85000.00");
    expect(moedaParaDecimal("")).toBe("");
  });
  it("mostra o valor guardado em reais", () => {
    expect(formatarMoeda("85000.00")).toBe("R$ 85.000,00");
    expect(formatarMoeda("92500.5")).toBe("R$ 92.500,50");
    expect(decimalParaMascara("85000.00")).toBe("85.000,00");
    expect(formatarMoeda(null)).toBe("");
  });
});
