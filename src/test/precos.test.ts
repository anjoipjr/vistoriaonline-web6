import { describe, expect, it } from "vitest";
import { precoDaFoto, resumoPedido, tipoCobranca } from "@/lib/precos";

describe("preço das fotos do pedido", () => {
  it("cobra 300 reais por foto principal", () => {
    expect(precoDaFoto("diagonal-fe", false)).toBe(300);
    expect(precoDaFoto("chassi", false)).toBe(300);
  });
  it("cobra 250 reais por foto adicional", () => {
    expect(precoDaFoto("motor", false)).toBe(250);
    expect(precoDaFoto("painel", false)).toBe(250);
  });
  it("cobra 299 reais por qualquer foto de um pedido posterior, mesmo uma posição nova", () => {
    expect(tipoCobranca("diagonal-fe", true)).toBe("atualizacao");
    expect(precoDaFoto("diagonal-fe", true)).toBe(299);
    expect(precoDaFoto("motor", true)).toBe(299);
    expect(resumoPedido([{ posicao: "motor", pedidoPosterior: true }, { posicao: "chassi", pedidoPosterior: true }]).total).toBe("598.00");
  });
  it("não muda o valor de cada foto conforme a quantidade", () => {
    const dez = ["diagonal-fe", "diagonal-fd", "diagonal-te", "diagonal-td", "chassi", "chassi-vidro"].map((posicao) => ({ posicao, pedidoPosterior: false }));
    expect(resumoPedido(dez).total).toBe("1800.00");
  });
  it("soma o resumo por tipo de foto", () => {
    const resumo = resumoPedido([{ posicao: "diagonal-fe", pedidoPosterior: false }, { posicao: "motor", pedidoPosterior: false }, { posicao: "painel", pedidoPosterior: false }, { posicao: "chassi", pedidoPosterior: true }]);
    expect(resumo.quantidade).toBe(4);
    expect(resumo.linhas).toEqual([
      { tipo: "principal", quantidade: 1, valor: "300.00", subtotal: "300.00" },
      { tipo: "adicional", quantidade: 2, valor: "250.00", subtotal: "500.00" },
      { tipo: "atualizacao", quantidade: 1, valor: "299.00", subtotal: "299.00" },
    ]);
    expect(resumo.total).toBe("1099.00");
  });
});
