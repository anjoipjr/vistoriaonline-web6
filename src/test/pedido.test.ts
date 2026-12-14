import { describe, expect, it } from "vitest";
import { tempoRestante, etapasConcluidas, rotuloAnalise } from "@/lib/pedido";

describe("cronômetro de entrega", () => {
  const pago = Date.parse("2026-12-14T12:00:00Z");
  const prazo = new Date(pago + 24 * 3600 * 1000).toISOString();
  it("começa em 24 horas quando o pagamento é confirmado", () => {
    expect(tempoRestante(prazo, pago)).toBe("1d 00:00:00");
    expect(tempoRestante(prazo, pago + 1000)).toBe("23:59:59");
  });
  it("fica vazio quando o prazo acaba", () => {
    expect(tempoRestante(prazo, pago + 24 * 3600 * 1000)).toBe("");
  });
});


describe("etapas e controle do cliente", () => {
  const base = { id: "pedido", fotos: ["motor"], quantidade: 1, total: "250.00", pago_em: "2026-12-14T12:00:00Z", prazo_em: "2026-12-15T12:00:00Z" };
  it("pedido feito aguarda confirmação mesmo quando o cliente informa pagamento", () => {
    expect(etapasConcluidas({ pagas: [], pendente: { ...base, pix: "pix", created_at: "2026-12-14T12:00:00Z", informado_em: "2026-12-14T12:01:00Z" } })).toBe(1);
  });
  it("pagamento confirmado marca a produção, sem finalizar", () => {
    expect(etapasConcluidas({ pagas: ["motor"], pendente: null, andamento: { ...base, status: "pago" } })).toBe(3);
  });
  it("finalização completa as quatro etapas", () => {
    expect(etapasConcluidas({ pagas: ["motor"], pendente: null, andamento: { ...base, status: "finalizado" } })).toBe(4);
  });
  it("um novo pedido volta a aguardar pagamento", () => {
    expect(etapasConcluidas({ pagas: ["motor"], pendente: { ...base, pix: "pix", created_at: "2026-12-14T12:00:00Z" }, andamento: { ...base, status: "finalizado" } })).toBe(1);
  });
  it("o cliente tem três situações internas independentes", () => {
    expect([rotuloAnalise("pre_analise"), rotuloAnalise("em_analise"), rotuloAnalise("aprovado")]).toEqual(["Pré-análise", "Em análise", "Aprovado"]);
  });
});
