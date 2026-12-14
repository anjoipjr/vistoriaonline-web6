export const CORES = ["AMARELA", "AZUL", "BEGE", "BRANCA", "CINZA", "DOURADA", "GRENÁ", "LARANJA", "MARROM", "PRATA", "PRETA", "ROSA", "ROXA", "VERDE", "VERMELHA", "FANTASIA"];
export function somenteNumeros(value: string) { return value.replace(/\D/g, ""); }
export function extrairCRLV(texto: string): Record<string, string> {
  const lines = texto.split(/\n/).map((s) => s.trim()).filter(Boolean);
  const textoUpper = texto.toUpperCase();
  if (!textoUpper.includes("CERTIFICADO DE REGISTRO") || !textoUpper.includes("LICENCIAMENTO")) throw new Error("Selecione um CRLV digital válido.");
  const placa = textoUpper.match(/\b[A-Z]{3}[0-9][A-Z0-9][0-9]{2}\b/)?.[0] ?? "";
  const chassi = textoUpper.match(/\b[A-HJ-NPR-Z0-9]{17}\b/)?.[0] ?? "";
  const anos = textoUpper.match(/^\s*((?:19|20)\d{2})[^\S\n]+((?:19|20)\d{2})\s*$/m);
  const marcaLinha = lines.map((l) => l.toUpperCase().replace(/^MARCA\s*\/\s*MODELO(?:\s*\/\s*VERSÃO)?\s*:?\s*/, ""))
    .find((l) => /^[A-Z][A-Z .-]*\/[A-Z0-9]/.test(l) && !/^(?:PLACA|MARCA|CPF|COR|POTÊNCIA|ANO|FABR|MOD|CATEGORIA)\b/.test(l)) ?? "";
  const slash = marcaLinha.indexOf("/");
  const cor = CORES.find((c) => new RegExp(`\\b${c}\\b`).test(textoUpper)) ?? "";
  return { placa, chassi, marca: slash > 0 ? marcaLinha.slice(0, slash) : "", modelo: slash > 0 ? marcaLinha.slice(slash + 1) : "", ano_fabricacao: anos?.[1] ?? "", ano: anos?.[2] ?? "", cor, renavam: textoUpper.match(/\b\d{11}\b/)?.[0] ?? "" };
}
async function carregarPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).href;
  return pdfjs;
}
// Desenha a primeira página inteira como imagem: não depende do leitor de PDF do navegador,
// que é bloqueado dentro de prévias embutidas e em celulares.
export async function primeiraPaginaComoImagem(dados: Uint8Array, largura = 900): Promise<string> {
  const pdfjs = await carregarPdfjs();
  const task = pdfjs.getDocument({ data: dados.slice() });
  try {
    const page = await (await task.promise).getPage(1);
    const viewport = page.getViewport({ scale: largura / page.getViewport({ scale: 1 }).width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport }).promise;
    return canvas.toDataURL("image/jpeg", 0.9);
  } finally { await task.destroy(); }
}
export async function lerCRLV(file: File) {
  if (file.size > 10 * 1024 * 1024) throw new Error("O PDF deve ter até 10 MB.");
  const pdfjs = await carregarPdfjs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await task.promise;
    if (doc.numPages > 5) throw new Error("Envie apenas o documento digital do carro, com até 5 páginas.");
    let text = "";
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      for (const item of content.items) if ("str" in item) text += item.str + (item.hasEOL ? "\n" : " ");
    }
    return extrairCRLV(text);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Selecione") || error instanceof Error && error.message.startsWith("Envie")) throw error;
    throw new Error("Não foi possível ler o PDF. Envie o documento digital do carro.");
  } finally { await task.destroy(); }
}
