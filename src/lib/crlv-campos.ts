// Todos os campos do CRLV digital, na ordem em que aparecem no documento.
// The PHP validator uses the same keys (CRLV_FIELDS in bootstrap.php).
export type CampoCrlv = { key: string; rotulo: string; grupo: string; longo?: boolean };
export const GRUPOS_CRLV = ["Identificação", "Veículo", "Características", "Proprietário e emissão", "Seguro DPVAT", "Observações"] as const;
export const CAMPOS_CRLV: CampoCrlv[] = [
  { key: "uf", rotulo: "DETRAN (UF)", grupo: "Identificação" },
  { key: "renavam", rotulo: "Código RENAVAM", grupo: "Identificação" },
  { key: "placa", rotulo: "Placa", grupo: "Identificação" },
  { key: "exercicio", rotulo: "Exercício", grupo: "Identificação" },
  { key: "ano_fabricacao", rotulo: "Ano fabricação", grupo: "Identificação" },
  { key: "ano_modelo", rotulo: "Ano modelo", grupo: "Identificação" },
  { key: "numero_crv", rotulo: "Número do CRV", grupo: "Identificação" },
  { key: "codigo_seguranca_cla", rotulo: "Código de segurança do CLA", grupo: "Identificação" },
  { key: "cat", rotulo: "CAT", grupo: "Identificação" },
  { key: "marca_modelo_versao", rotulo: "Marca / Modelo / Versão", grupo: "Veículo" },
  { key: "especie_tipo", rotulo: "Espécie / Tipo", grupo: "Veículo" },
  { key: "placa_anterior_uf", rotulo: "Placa anterior / UF", grupo: "Veículo" },
  { key: "chassi", rotulo: "Chassi", grupo: "Veículo" },
  { key: "cor_predominante", rotulo: "Cor predominante", grupo: "Veículo" },
  { key: "combustivel", rotulo: "Combustível", grupo: "Veículo" },
  { key: "categoria", rotulo: "Categoria", grupo: "Características" },
  { key: "capacidade", rotulo: "Capacidade", grupo: "Características" },
  { key: "potencia_cilindrada", rotulo: "Potência / Cilindrada", grupo: "Características" },
  { key: "peso_bruto_total", rotulo: "Peso bruto total", grupo: "Características" },
  { key: "motor", rotulo: "Motor", grupo: "Características" },
  { key: "cmt", rotulo: "CMT", grupo: "Características" },
  { key: "eixos", rotulo: "Eixos", grupo: "Características" },
  { key: "lotacao", rotulo: "Lotação", grupo: "Características" },
  { key: "carroceria", rotulo: "Carroceria", grupo: "Características" },
  { key: "nome", rotulo: "Nome", grupo: "Proprietário e emissão" },
  { key: "cpf_cnpj", rotulo: "CPF / CNPJ", grupo: "Proprietário e emissão" },
  { key: "local", rotulo: "Local", grupo: "Proprietário e emissão" },
  { key: "data", rotulo: "Data", grupo: "Proprietário e emissão" },
  { key: "assinatura", rotulo: "Assinado digitalmente pelo DETRAN", grupo: "Proprietário e emissão" },
  { key: "emissao", rotulo: "Emissão do documento", grupo: "Proprietário e emissão", longo: true },
  { key: "dpvat_cat_tarif", rotulo: "Cat. tarif", grupo: "Seguro DPVAT" },
  { key: "dpvat_data_quitacao", rotulo: "Data de quitação", grupo: "Seguro DPVAT" },
  { key: "dpvat_pagamento", rotulo: "Pagamento (cota única / parcelado)", grupo: "Seguro DPVAT" },
  { key: "dpvat_repasse_fns", rotulo: "Repasse ao Fundo Nacional de Saúde (R$)", grupo: "Seguro DPVAT" },
  { key: "dpvat_custo_bilhete", rotulo: "Custo do bilhete (R$)", grupo: "Seguro DPVAT" },
  { key: "dpvat_custo_efetivo", rotulo: "Custo efetivo do seguro (R$)", grupo: "Seguro DPVAT" },
  { key: "dpvat_repasse_denatran", rotulo: "Repasse ao Departamento Nacional de Trânsito (R$)", grupo: "Seguro DPVAT" },
  { key: "dpvat_iof", rotulo: "Valor do IOF (R$)", grupo: "Seguro DPVAT" },
  { key: "dpvat_total", rotulo: "Valor total a ser pago pelo segurado (R$)", grupo: "Seguro DPVAT" },
  { key: "observacoes", rotulo: "Observações do veículo", grupo: "Observações", longo: true },
  { key: "informacoes_seguro", rotulo: "Informações do seguro DPVAT", grupo: "Observações", longo: true },
];
export const CHAVES_CRLV = CAMPOS_CRLV.map((c) => c.key);

// Rótulo impresso no documento -> campo. null = título de quadro que só delimita a área.
const ROTULOS: Record<string, string | null> = {
  "CÓDIGO RENAVAM": "renavam", "PLACA": "placa", "EXERCÍCIO": "exercicio", "ANO FABRICAÇÃO": "ano_fabricacao", "ANO MODELO": "ano_modelo",
  "NÚMERO DO CRV": "numero_crv", "CÓDIGO DE SEGURANÇA DO CLA": "codigo_seguranca_cla", "CAT": "cat", "MARCA / MODELO / VERSÃO": "marca_modelo_versao",
  "ESPÉCIE / TIPO": "especie_tipo", "PLACA ANTERIOR / UF": "placa_anterior_uf", "CHASSI": "chassi", "COR PREDOMINANTE": "cor_predominante", "COMBUSTÍVEL": "combustivel",
  "CATEGORIA": "categoria", "CAPACIDADE": "capacidade", "POTÊNCIA/CILINDRADA": "potencia_cilindrada", "PESO BRUTO TOTAL": "peso_bruto_total", "MOTOR": "motor",
  "CMT": "cmt", "EIXOS": "eixos", "LOTAÇÃO": "lotacao", "CARROCERIA": "carroceria", "NOME": "nome", "CPF / CNPJ": "cpf_cnpj", "LOCAL": "local", "DATA": "data",
  "ASSINADO DIGITALMENTE PELO DETRAN": "assinatura", "CAT. TARIF": "dpvat_cat_tarif", "DATA DE QUITAÇÃO": "dpvat_data_quitacao", "PAGAMENTO": "dpvat_pagamento",
  "FUNDO NACIONAL DE SAÚDE (R$)": "dpvat_repasse_fns", "BILHETE (R$)": "dpvat_custo_bilhete", "DO SEGURO (R$)": "dpvat_custo_efetivo", "TRÂNSITO (R$)": "dpvat_repasse_denatran",
  "VALOR DO IOF (R$)": "dpvat_iof", "PELO SEGURADO (R$)": "dpvat_total", "OBSERVAÇÕES DO VEÍCULO": "observacoes", "INFORMAÇÕES DO SEGURO DPVAT": "informacoes_seguro",
  "MENSAGENS SENATRAN": null, "DADOS DO SEGURO DPVAT": null, "CERTIFICADO DE REGISTRO E LICENCIAMENTO DE VEÍCULO - DIGITAL": null,
};
// Textos fixos do formulário que não são rótulo nem valor.
const RUIDO = new Set(["QRCODE", "REPASSE OBRIGATÓRIO AO", "CUSTO DO", "CUSTO EFETIVO", "VALOR TOTAL A SER PAGO", "DEPARTAMENTO NACIONAL DE", "COTA ÚNICA", "PARCELADO",
  "REPÚBLICA FEDERATIVA DO BRASIL", "MINISTÉRIO DOS TRANSPORTES", "SECRETARIA NACIONAL DE TRÂNSITO - SENATRAN", "MINISTÉRIO DA INFRAESTRUTURA", "DEPARTAMENTO NACIONAL DE TRÂNSITO - DENATRAN"]);
// Áreas de texto livre: recebem todas as linhas abaixo do título, sem limite de distância.
const LIVRES = new Set<string | null>(["observacoes", "informacoes_seguro", null]);

export type ItemTexto = { s: string; x: number; y: number; rot?: number };
const norm = (s: string) => s.trim().replace(/\s+/g, " ").toUpperCase();

// Cada valor pertence ao rótulo logo acima dele, na mesma coluna do formulário.
// x/y em pontos do PDF (y cresce para cima); largura = largura da página.
export function extrairCampos(itens: ItemTexto[], largura: number): Record<string, string> {
  const campos: Record<string, string> = Object.fromEntries(CHAVES_CRLV.map((k) => [k, ""]));
  const rotulos: { key: string | null; x: number; y: number }[] = [];
  const valores: ItemTexto[] = [];
  let detran: ItemTexto | undefined;
  for (const item of itens) {
    const texto = norm(item.s);
    if (!texto || item.rot) continue;
    const uf = texto.match(/^DETRAN\s*-\s*([A-Z]{2})?$/);
    if (uf) { detran = item; if (uf[1]) campos["uf"] = uf[1]; continue; }
    if (texto.startsWith("DOCUMENTO EMITIDO")) { campos["emissao"] = item.s.trim(); continue; }
    if (RUIDO.has(texto)) continue;
    if (texto in ROTULOS) rotulos.push({ key: ROTULOS[texto] ?? null, x: item.x, y: item.y });
    else valores.push(item);
  }
  const meio = largura / 2;
  const partes: Record<string, ItemTexto[]> = {};
  for (const v of valores) {
    if (detran && !campos["uf"] && Math.abs(v.y - detran.y) < 2 && /^[A-Za-z]{2}$/.test(v.s.trim())) { campos["uf"] = v.s.trim().toUpperCase(); continue; }
    // Candidatos: rótulos acima, na mesma metade da folha e que começam antes (ou junto) do valor.
    const acima = rotulos.filter((r) => r.y > v.y && (r.x < meio) === (v.x < meio) && r.x <= v.x + 3).sort((a, b) => b.x - a.x);
    let dono: { key: string | null } | undefined;
    for (let i = 0; i < acima.length && !dono; ) {
      // Coluna = rótulos alinhados (até 4 pt); vale o mais próximo, se estiver na mesma célula.
      const x0 = acima[i]?.x ?? 0; let j = i; const coluna: typeof acima = [];
      while (j < acima.length && x0 - (acima[j]?.x ?? 0) <= 4) { const r = acima[j]; if (r) coluna.push(r); j++; }
      const perto = coluna.sort((a, b) => a.y - b.y)[0];
      if (perto && (LIVRES.has(perto.key) || perto.y - v.y <= 34)) dono = perto;
      i = j;
    }
    if (dono?.key) (partes[dono.key] ??= []).push(v);
  }
  for (const [key, lista] of Object.entries(partes)) {
    lista.sort((a, b) => b.y - a.y || a.x - b.x);
    let texto = ""; let y = lista[0]?.y ?? 0;
    for (const p of lista) { texto += (texto ? (Math.abs(p.y - y) > 2 ? "\n" : " ") : "") + p.s.trim(); y = p.y; }
    campos[key] = LIVRES.has(key) ? texto : texto.replace(/\n/g, " ");
  }
  return campos;
}
