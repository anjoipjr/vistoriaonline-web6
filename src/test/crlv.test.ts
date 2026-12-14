import { describe, expect, it } from "vitest";
import { CORES, extrairCRLV, somenteNumeros } from "@/lib/crlv";

// Texto com o layout do CRLV digital de exemplo (placa RRP6A53).
const CRLV = `REPÚBLICA FEDERATIVA DO BRASIL
MINISTÉRIO DOS TRANSPORTES
CERTIFICADO DE REGISTRO DE VEÍCULO AUTOMOTOR E LICENCIAMENTO
PLACA RRP6A53
CHASSI 93HRV3850PK118698
MARCA/MODELO HONDA/HR-V EXL HS
EXERCÍCIO
RRP6A53   2025
2023   2023
COR CINZA
RENAVAM 01335979180`;

describe("leitura do CRLV", () => {
  it("preenche os dados do formulário a partir do documento", () => {
    const dados = extrairCRLV(CRLV);
    expect(dados['placa']).toBe("RRP6A53");
    expect(dados['chassi']).toBe("93HRV3850PK118698");
    expect(dados['marca']).toBe("HONDA");
    expect(dados['modelo']).toBe("HR-V EXL HS");
    expect(dados['ano_fabricacao']).toBe("2023"); // não confundir com o exercício (2025)
    expect(dados['ano']).toBe("2023");
    expect(dados['cor']).toBe("CINZA");
    expect(dados['renavam']).toBe("01335979180");
  });

  it("recusa documento que não é CRLV", () => {
    expect(() => extrairCRLV("NOTA FISCAL ELETRONICA")).toThrow("Selecione um CRLV digital válido.");
  });

  it("ignora os rótulos de ano antes da marca em linha separada", () => {
    const texto = CRLV.replace("MARCA/MODELO HONDA/HR-V EXL HS\nANO FABR/MOD 2025 2023", "ANO FABR/MOD 2025 2023\nMARCA/MODELO\nHONDA/HR-V EXL HS");
    expect(extrairCRLV(texto)['marca']).toBe("HONDA");
    expect(extrairCRLV(texto)['modelo']).toBe("HR-V EXL HS");
  });

  it("tem as 16 cores do catálogo", () => {
    expect(CORES).toHaveLength(16);
    expect(CORES).toContain("FANTASIA");
  });

  it("só aceita números no KM", () => {
    expect(somenteNumeros("45.320 km")).toBe("45320");
    expect(somenteNumeros("abc12x3")).toBe("123");
  });
});
