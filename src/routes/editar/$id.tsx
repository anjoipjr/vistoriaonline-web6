import { session as verificarSessao } from "@/lib/external.functions";
import { ehAdmin } from "@/lib/vistorias";
import { createFileRoute, redirect, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import { toast } from "sonner";
import { atualizar, type Vistoria } from "@/lib/external.functions";
import { vistoriaQuery } from "@/lib/vistorias";
import { CORES, somenteNumeros } from "@/lib/crlv";
import { fipeQuery } from "@/lib/fipe";
import { decimalParaMascara, mascaraMoeda, moedaParaDecimal } from "@/lib/moeda";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/editar/$id")({
  head: () => ({ meta: [
    { title: "Editar carro — Vistoria Online" },
    { name: "description", content: "Atualize os dados e a quilometragem do veículo." },
    { property: "og:title", content: "Editar carro — Vistoria Online" },
    { property: "og:description", content: "Edição dos dados do veículo sem alterar as fotos da vistoria." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  beforeLoad: async ({ params }) => { const conta = await verificarSessao(); if (!conta) throw redirect({ to: "/" }); if (!ehAdmin(conta)) throw redirect({ to: "/pedido/$id", params: { id: params.id } }); },loader: ({ context, params }) => context.queryClient.ensureQueryData(vistoriaQuery(params.id)),
  component: Editar,
  errorComponent: () => <main className="mx-auto max-w-7xl p-8"><p>Não foi possível abrir o cadastro. Faça login ou verifique a conexão.</p><Link to="/" className="mt-4 block underline">Voltar aos carros</Link></main>,
});

function dadosIniciais(v: Vistoria): Record<string, string> {
  const campos = ["placa", "marca", "modelo", "ano_fabricacao", "ano", "cor", "chassi", "renavam", "combustivel", "km", "cambio", "retrovisor", "vidros", "observacoes"] as const;
  return { ...Object.fromEntries(campos.map((campo) => [campo, v[campo] ?? ""])), valor_fipe: decimalParaMascara(v.valor_fipe), valor_venda: decimalParaMascara(v.valor_venda) };
}

function Editar() {
  const { id } = Route.useParams();
  const { data: v } = useSuspenseQuery(vistoriaQuery(id));
  const [dados, setDados] = useState<Record<string, string>>(() => dadosIniciais(v));
  const [marcaId, setMarcaId] = useState("");
  const [modeloId, setModeloId] = useState("");
  const [enviando, setEnviando] = useState(false);
  const marcas = useQuery(fipeQuery());
  const modelos = useQuery({ ...fipeQuery(marcaId), enabled: !!marcaId });
  const anos = useQuery({ ...fipeQuery(marcaId, modeloId), enabled: !!modeloId });
  const salvar = useServerFn(atualizar);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const alterar = (key: string, value: string) => setDados((atual) => ({ ...atual, [key]: value }));

  async function confirmar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    try {
      await salvar({ data: { id, dados: { ...dados, valor_fipe: moedaParaDecimal(dados["valor_fipe"] ?? ""), valor_venda: moedaParaDecimal(dados["valor_venda"] ?? "") } } });
      await qc.invalidateQueries({ queryKey: ["vistorias"] });
      toast.success("Dados do carro atualizados.");
      await navigate({ to: "/vistoria/$id", params: { id } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar as alterações.");
    } finally {
      setEnviando(false);
    }
  }

  return <main className="mx-auto max-w-7xl px-4 py-8">
    <Link to="/vistoria/$id" params={{ id }} className="inline-flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft size={16} />Voltar às fotos</Link>
    <p className="mt-6 text-sm text-muted-foreground">{v.placa}</p>
    <h1 className="font-display text-4xl font-bold uppercase">Editar carro</h1>
    <p className="mt-2 text-sm text-muted-foreground">As fotos e o documento enviados serão mantidos.</p>
    <form onSubmit={confirmar} className="mt-8 space-y-6 border-t pt-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <div className="space-y-2"><Label htmlFor="placa">Placa *</Label><Input id="placa" required maxLength={8} value={dados['placa'] ?? ""} onChange={(e) => alterar("placa", e.target.value.toUpperCase())} /></div>
        <div className="space-y-2"><Label htmlFor="marca">Marca *</Label><select id="marca" className="field-select" required value={marcaId || dados['marca'] || ""} onChange={(e) => { setMarcaId(e.target.value); setModeloId(""); setDados((atual) => ({ ...atual, marca: marcas.data?.find((m) => m.codigo === e.target.value)?.nome ?? "", modelo: "", ano: "" })); }}><option value="">Selecione</option>{!marcaId && dados['marca'] && <option value={dados['marca']}>{dados['marca']}</option>}{marcas.data?.map((m) => <option key={m.codigo} value={m.codigo}>{m.nome}</option>)}</select>{marcas.isError && <p className="text-xs text-destructive">Catálogo indisponível</p>}</div>
        <div className="space-y-2"><Label htmlFor="modelo">Modelo *</Label><select id="modelo" className="field-select" required value={modeloId || dados['modelo'] || ""} onChange={(e) => { setModeloId(e.target.value); setDados((atual) => ({ ...atual, modelo: modelos.data?.find((m) => m.codigo === e.target.value)?.nome ?? "", ano: "" })); }}><option value="">{modelos.isFetching ? "Carregando…" : "Selecione"}</option>{!modeloId && dados['modelo'] && <option value={dados['modelo']}>{dados['modelo']}</option>}{marcaId && modelos.data?.map((m) => <option key={m.codigo} value={m.codigo}>{m.nome}</option>)}</select></div>
        <div className="space-y-2"><Label htmlFor="ano">Ano modelo</Label><select id="ano" className="field-select" value={dados['ano'] ?? ""} onChange={(e) => alterar("ano", e.target.value)}><option value="">Selecione</option>{dados['ano'] && <option value={dados['ano']}>{dados['ano']}</option>}{modeloId && [...new Set(anos.data?.map((a) => a.nome.split(" ")[0]) ?? [])].filter((a): a is string => !!a && a !== dados['ano']).map((a) => <option key={a}>{a}</option>)}</select></div>
        <div className="space-y-2"><Label htmlFor="cor">Cor</Label><select id="cor" className="field-select" value={dados['cor'] ?? ""} onChange={(e) => alterar("cor", e.target.value)}><option value="">Selecione</option>{dados['cor'] && !CORES.includes(dados['cor']) && <option value={dados['cor']}>{dados['cor']}</option>}{CORES.map((cor) => <option key={cor}>{cor}</option>)}</select></div>
        {[['ano_fabricacao', 'Ano fabricação'], ['chassi', 'Chassi'], ['renavam', 'Renavam'], ['km', 'KM total']].map(([campo, titulo]) => campo && <div key={campo} className="space-y-2"><Label htmlFor={campo}>{titulo}</Label><Input id={campo} inputMode={campo === "km" || campo === "ano_fabricacao" ? "numeric" : "text"} maxLength={campo === "km" ? 15 : undefined} value={dados[campo] ?? ""} onChange={(e) => alterar(campo, campo === "km" || campo === "ano_fabricacao" ? somenteNumeros(e.target.value) : e.target.value)} /></div>)}
        {([["cambio", "Câmbio", ["Manual", "Automático"]], ["retrovisor", "Retrovisor", ["Manual", "Elétrico"]], ["vidros", "Vidros", ["Manual", "Elétrico"]]] as const).map(([campo, titulo, opcoes]) => <div key={campo} className="space-y-2"><Label htmlFor={campo}>{titulo}</Label><select id={campo} className="field-select" value={dados[campo] ?? ""} onChange={(e) => alterar(campo, e.target.value)}><option value="">Selecione</option>{dados[campo] && !(opcoes as readonly string[]).includes(dados[campo] ?? "") && <option value={dados[campo]}>{dados[campo]}</option>}{opcoes.map((opcao) => <option key={opcao}>{opcao}</option>)}</select></div>)}
        {([['valor_fipe','Valor de tabela FIPE'],['valor_venda','Valor de venda']] as const).map(([k,l])=><div key={k} className="space-y-2"><Label htmlFor={k}>{l}</Label><div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span><Input id={k} inputMode="numeric" placeholder="0,00" className="pl-9" value={dados[k]??''} onChange={e=>alterar(k,mascaraMoeda(e.target.value))}/></div></div>)}
      </div>
      <div className="space-y-2"><Label htmlFor="observacoes">Observações</Label><Textarea id="observacoes" maxLength={10000} value={dados['observacoes'] ?? ""} onChange={(e) => alterar("observacoes", e.target.value)} /></div>
      <div className="flex flex-wrap gap-3"><Button size="lg" disabled={enviando} type="submit">{enviando ? <LoaderCircle className="animate-spin" /> : <Save size={18} />}{enviando ? "Salvando…" : "Salvar alterações"}</Button><Button asChild size="lg" variant="outline"><Link to="/vistoria/$id" params={{ id }}>Cancelar</Link></Button></div>
    </form>
  </main>;
}
