// Valores em reais: a tela mostra "85.000,00" e o servidor guarda "85000.00".
const digitos = (texto: string) => texto.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 12);

/** Formata enquanto a pessoa digita: os dois últimos números são os centavos. */
export function mascaraMoeda(texto: string): string {
  const d = digitos(texto);
  if (!d) return "";
  return (Number(d) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
/** "85.000,00" → "85000.00" (vazio continua vazio). */
export function moedaParaDecimal(texto: string): string {
  const d = digitos(texto);
  return d ? (Number(d) / 100).toFixed(2) : "";
}
/** "85000.00" → "85.000,00", para abrir o valor guardado no formulário. */
export function decimalParaMascara(valor: string | null | undefined): string {
  const n = Number(valor);
  return valor == null || valor === "" || !Number.isFinite(n) ? "" : mascaraMoeda(n.toFixed(2));
}
/** "85000.00" → "R$ 85.000,00" (vazio quando não há valor). */
export function formatarMoeda(valor: string | null | undefined): string {
  const m = decimalParaMascara(valor);
  return m ? `R$ ${m}` : "";
}
