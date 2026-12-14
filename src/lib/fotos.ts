export type Vista =
  | "diagonal-fe" | "diagonal-fd" | "diagonal-te" | "diagonal-td"
  | "vistoriador" | "frente" | "traseira" | "lateral-d" | "lateral-d-placa" | "lateral-e" | "lateral-e-placa"
  | "painel" | "cambio" | "retrovisor" | "parabrisa" | "vidros" | "chassi" | "chassi-vidro"
  | "placa-dianteira" | "placa-traseira" | "placa"
  | "estepe" | "medida-pneu" | "pneu-de" | "pneu-dd" | "pneu-td" | "pneu-te" | "motor";

export type PosicaoFoto = { key: Vista; titulo: string; dica: string; grupo: "Externo" | "Interno" | "Identificação" | "Pneus e motor" };

export const POSICOES: PosicaoFoto[] = [
  { key: "diagonal-fe", titulo: "Diagonal frontal esquerda", dica: "Frente e lado do motorista, com a placa visível.", grupo: "Externo" },
  { key: "diagonal-fd", titulo: "Diagonal frontal direita", dica: "Frente e lado do passageiro, com a placa visível.", grupo: "Externo" },
  { key: "diagonal-te", titulo: "Diagonal traseira esquerda", dica: "Traseira e lado do motorista, com a placa visível.", grupo: "Externo" },
  { key: "diagonal-td", titulo: "Diagonal traseira direita", dica: "Traseira e lado do passageiro, com a placa visível.", grupo: "Externo" },
  { key: "vistoriador", titulo: "Vistoriador em frente à placa", dica: "Fique de pé na frente do carro, com a placa dianteira visível.", grupo: "Externo" },
  { key: "frente", titulo: "Frente", dica: "Carro inteiro de frente, placa legível.", grupo: "Externo" },
  { key: "traseira", titulo: "Traseira", dica: "Carro inteiro de trás, placa legível.", grupo: "Externo" },
  { key: "lateral-d", titulo: "Lateral direita", dica: "Lado direito inteiro, de frente para a porta.", grupo: "Externo" },
  { key: "lateral-d-placa", titulo: "Lateral direita com placa", dica: "Na diagonal traseira direita, mostrando lateral e placa.", grupo: "Externo" },
  { key: "lateral-e", titulo: "Lateral esquerda", dica: "Lado esquerdo inteiro, de frente para a porta.", grupo: "Externo" },
  { key: "lateral-e-placa", titulo: "Lateral esquerda com placa", dica: "Na diagonal traseira esquerda, mostrando lateral e placa.", grupo: "Externo" },
  { key: "painel", titulo: "Painel ligado (KM total)", dica: "Carro ligado, quilometragem total legível.", grupo: "Interno" },
  { key: "cambio", titulo: "Câmbio", dica: "Alavanca do câmbio, mostrando se é manual ou automático.", grupo: "Interno" },
  { key: "retrovisor", titulo: "Retrovisor", dica: "Retrovisor e o comando, mostrando se é manual ou elétrico.", grupo: "Interno" },
  { key: "parabrisa", titulo: "Para-brisa de dentro para fora", dica: "De dentro do carro, mostrando o vidro dianteiro inteiro.", grupo: "Interno" },
  { key: "vidros", titulo: "Vidros", dica: "Botões ou manivela da porta, mostrando se é manual ou elétrico.", grupo: "Interno" },
  { key: "chassi", titulo: "Chassi", dica: "Número do chassi gravado, bem de perto e legível.", grupo: "Identificação" },
  { key: "chassi-vidro", titulo: "Chassi gravado nos vidros", dica: "Gravação do chassi no canto do vidro.", grupo: "Identificação" },
  { key: "placa-dianteira", titulo: "Placa dianteira", dica: "Placa da frente bem de perto, letras e números legíveis.", grupo: "Identificação" },
  { key: "placa-traseira", titulo: "Placa traseira", dica: "Placa de trás bem de perto, letras e números legíveis.", grupo: "Identificação" },
  { key: "placa", titulo: "Placa", dica: "Placa do carro bem de perto, letras e números legíveis.", grupo: "Identificação" },
  { key: "estepe", titulo: "Estepe", dica: "Porta-malas aberto, estepe e ferramentas visíveis.", grupo: "Pneus e motor" },
  { key: "medida-pneu", titulo: "Medida do pneu", dica: "Números da lateral do pneu (ex.: 185/65 R15).", grupo: "Pneus e motor" },
  { key: "pneu-de", titulo: "Pneu dianteiro esquerdo", dica: "Roda e pneu inteiros.", grupo: "Pneus e motor" },
  { key: "pneu-dd", titulo: "Pneu dianteiro direito", dica: "Roda e pneu inteiros.", grupo: "Pneus e motor" },
  { key: "pneu-td", titulo: "Pneu traseiro direito", dica: "Roda e pneu inteiros.", grupo: "Pneus e motor" },
  { key: "pneu-te", titulo: "Pneu traseiro esquerdo", dica: "Roda e pneu inteiros.", grupo: "Pneus e motor" },
  { key: "motor", titulo: "Motor", dica: "Capô aberto, motor inteiro visível.", grupo: "Pneus e motor" },
];

export const PRINCIPAIS: Vista[] = ["diagonal-fe", "diagonal-fd", "diagonal-te", "diagonal-td", "chassi", "chassi-vidro"];
/** Fotos em destaque no topo do carro: têm histórico, mas não entram nas barras de andamento. */
export const DESTAQUE: Vista[] = ["placa"];
export const ADICIONAIS: Vista[] = POSICOES.map((p) => p.key).filter((k) => !PRINCIPAIS.includes(k) && !DESTAQUE.includes(k));

export function fotosFaltando(fotos: Partial<Record<Vista, unknown>>): PosicaoFoto[] {
  return POSICOES.filter((p) => PRINCIPAIS.includes(p.key) && !fotos[p.key]);
}
function percentual(fotos: Record<string, unknown>, grupo: Vista[]): number {
  if (!grupo.length) return 0;
  return Math.floor((grupo.filter((k) => Boolean(fotos[k])).length / grupo.length) * 100);
}
/** Adicionais que contam neste carro: os modelos que o usuário removeu saem, salvo se já têm foto. */
export function adicionaisAtivas(fotos: Record<string, unknown>, ocultas: readonly string[] = []): Vista[] {
  return ADICIONAIS.filter((k) => Boolean(fotos[k]) || !ocultas.includes(k));
}
/** Primeira barra: principais de 0 a 100%. */
export function progressoPrincipais(fotos: Record<string, unknown>): number { return percentual(fotos, PRINCIPAIS); }
/** Segunda barra: adicionais que ficaram no carro, de 0 a 100%, somadas a partir de 100%. */
export function progressoAdicionais(fotos: Record<string, unknown>, ocultas: readonly string[] = []): number { return percentual(fotos, adicionaisAtivas(fotos, ocultas)); }
/** Progresso total: principais levam a 100%; só depois as adicionais (opcionais) somam até 200%. */
export function progressoFotos(fotos: Record<string, unknown>, ocultas: readonly string[] = []): number {
  const p = progressoPrincipais(fotos);
  return p < 100 ? p : 100 + progressoAdicionais(fotos, ocultas);
}
/** O cadastro fica concluído com as principais; adicionais são opcionais. */
export function statusFotos(fotos: Record<string, unknown>): string {
  if (progressoPrincipais(fotos) === 100) return "Concluída";
  return [...PRINCIPAIS, ...ADICIONAIS].some((k) => Boolean(fotos[k])) ? "Em andamento" : "Aguardando fotos";
}
