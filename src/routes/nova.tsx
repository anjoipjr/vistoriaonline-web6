import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { FileText, ArrowRight, Check, LoaderCircle } from "lucide-react";
import { cadastrar, session } from "@/lib/external.functions";
import { Entrar } from "@/components/Entrar";
import { lerCRLV, CORES, somenteNumeros } from "@/lib/crlv";
import { fipeQuery } from "@/lib/fipe";
import { mascaraMoeda, moedaParaDecimal } from "@/lib/moeda";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/nova")({ head: () => ({ meta: [
 { title: "Novo cadastro — Vistoria Online" }, { name: "description", content: "Cadastro de veículo com preenchimento manual ou importação do CRLV digital." },
 { property: "og:title", content: "Novo cadastro — Vistoria Online" }, { property: "og:description", content: "Documento, revisão do carro e confirmação do cadastro." },
 { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
]}), loader: () => session(), component: Pagina });
// Sem sessão, a pessoa entra com a conta criada pelo administrador e segue para o cadastro do carro.
function Pagina() { const conta = Route.useLoaderData(); return conta ? <Nova /> : <Entrar aviso="Entre com a sua conta para fazer um novo pedido de vistoria." />; }
function Nova() {
 const navigate = useNavigate(); const qc = useQueryClient(); const salvar = useServerFn(cadastrar);
 const [dados, setDados] = useState<Record<string, string>>({}); const [documento, setDocumento] = useState<File | null>(null);
 const [lendo, setLendo] = useState(false); const [enviando, setEnviando] = useState(false); const [marcaId, setMarcaId] = useState(""); const [modeloId, setModeloId] = useState("");
 const marcas = useQuery(fipeQuery()); const modelos = useQuery({ ...fipeQuery(marcaId), enabled: !!marcaId }); const anos = useQuery({ ...fipeQuery(marcaId, modeloId), enabled: !!modeloId });
 const alterar = (key: string, value: string) => setDados((d) => ({ ...d, [key]: value }));
 async function ler(file: File) {
  setLendo(true); setDocumento(null);
  try { const resultado = await lerCRLV(file); setDados((d) => ({ ...d, ...Object.fromEntries(Object.entries(resultado).filter(([, v]) => v)) })); setMarcaId(""); setModeloId(""); setDocumento(file); toast.success("Documento lido. Revise os dados do carro."); }
  catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível ler o documento."); } finally { setLendo(false); }
 }
 async function confirmar(e: React.FormEvent) {
  e.preventDefault(); setEnviando(true);
  try { const form = new FormData(); if (documento) form.set("documento", documento); form.set("dados", JSON.stringify({ ...dados, valor_fipe: moedaParaDecimal(dados["valor_fipe"] ?? ""), valor_venda: moedaParaDecimal(dados["valor_venda"] ?? "") })); const result = await salvar({ data: form }); await qc.invalidateQueries({ queryKey: ["vistorias"] }); toast.success("Cadastro confirmado. Escolha as fotos."); await navigate({ to: "/pedido/$id", params: { id: result.id } }); }
  catch(e) { toast.error(e instanceof Error ? e.message : "Falha ao confirmar cadastro."); } finally { setEnviando(false); }
 }
 return <main className="mx-auto max-w-7xl px-4 py-8">
  <p className="text-sm text-muted-foreground">Novo veículo</p><h1 className="font-display text-4xl font-bold uppercase">Cadastro do carro</h1>
  <ol aria-label="Etapas do cadastro" className="my-6 grid grid-cols-3 divide-x overflow-hidden rounded-lg border bg-card text-xs sm:text-sm">{["Dados do carro", "Confirmar cadastro", "Fotos da vistoria"].map((etapa, i) => <li key={etapa} {...(i === 0 ? { "aria-current": "step" as const } : {})} className={`flex flex-col items-center gap-1.5 px-2 py-3 text-center sm:flex-row sm:gap-3 sm:px-4 sm:text-left ${i === 0 ? "bg-primary/10 font-semibold text-foreground" : "text-muted-foreground"}`}><span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${i === 0 ? "bg-primary text-primary-foreground" : "border bg-background"}`}>{i + 1}</span><span className="leading-tight">{etapa}</span></li>)}</ol>
  <section className="py-4"><h2 className="font-display text-2xl font-bold">Documento do veículo <span className="align-middle text-sm font-normal normal-case text-muted-foreground">· opcional</span></h2><p className="mt-1 text-sm text-muted-foreground">Importar o CRLV preenche os dados sozinho e evita erros de digitação. Se preferir, preencha o formulário abaixo à mão e envie o documento depois.</p>
   <label className="mt-4 flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed bg-card p-5 text-center">
    {lendo ? <LoaderCircle className="animate-spin text-primary" /> : documento ? <Check className="text-primary" /> : <FileText className="text-primary" size={32} />}
    <span className="font-semibold">{lendo ? "Lendo CRLV digital…" : documento ? documento.name : "Importar CRLV digital (PDF)"}</span><span className="text-xs text-muted-foreground">{documento ? "Dados preenchidos pelo documento. Toque para trocar o arquivo." : "PDF · até 10 MB"}</span>
    <input type="file" accept="application/pdf" className="sr-only" aria-label="Enviar CRLV digital" disabled={lendo} onChange={(e) => { const f=e.target.files?.[0]; if(f) void ler(f); e.target.value=""; }} />
   </label>
  </section>
  <form onSubmit={confirmar} className="space-y-6 border-t pt-6"><h2 className="font-display text-2xl font-bold">Dados do carro</h2>{!documento && <p className="-mt-4 text-sm text-muted-foreground">Preenchimento manual. Placa, marca e modelo são obrigatórios.</p>}
   <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
    <div className="space-y-2"><Label htmlFor="placa">Placa *</Label><Input id="placa" required maxLength={8} value={dados['placa'] ?? ''} onChange={(e)=>alterar('placa',e.target.value.toUpperCase())}/></div>
    <div className="space-y-2"><Label htmlFor="marca">Marca *</Label><select id="marca" className="field-select" required value={marcaId || dados['marca'] || ''} onChange={(e)=>{setMarcaId(e.target.value);setModeloId('');setDados(d=>({...d,marca:marcas.data?.find(m=>m.codigo===e.target.value)?.nome??'',modelo:'',ano:''}));}}><option value="">Selecione</option>{!marcaId && dados['marca'] && <option value={dados['marca']}>{dados['marca']}</option>}{marcas.data?.map(m=><option key={m.codigo} value={m.codigo}>{m.nome}</option>)}</select>{marcas.isError && <p className="text-xs text-destructive">Catálogo indisponível</p>}</div>
    <div className="space-y-2"><Label htmlFor="modelo">Modelo *</Label><select id="modelo" className="field-select" required value={modeloId || dados['modelo'] || ''} onChange={(e)=>{setModeloId(e.target.value);setDados(d=>({...d,modelo:modelos.data?.find(m=>m.codigo===e.target.value)?.nome??'',ano:''}));}}><option value="">{modelos.isFetching?'Carregando…':'Selecione'}</option>{!modeloId && dados['modelo'] && <option value={dados['modelo']}>{dados['modelo']}</option>}{marcaId && modelos.data?.map(m=><option key={m.codigo} value={m.codigo}>{m.nome}</option>)}</select></div>
    <div className="space-y-2"><Label htmlFor="ano">Ano modelo</Label><select id="ano" className="field-select" value={dados['ano']??''} onChange={e=>alterar('ano',e.target.value)}><option value="">Selecione</option>{dados['ano'] && <option value={dados['ano']}>{dados['ano']}</option>}{modeloId && [...new Set(anos.data?.map(a=>a.nome.split(' ')[0])??[])].filter((a):a is string=>!!a && a!==dados['ano']).map(a=><option key={a}>{a}</option>)}</select></div>
    <div className="space-y-2"><Label htmlFor="cor">Cor</Label><select id="cor" className="field-select" value={dados['cor']??''} onChange={e=>alterar('cor',e.target.value)}><option value="">Selecione</option>{CORES.map(c=><option key={c}>{c}</option>)}</select></div>
    {[['ano_fabricacao','Ano fabricação'],['chassi','Chassi'],['renavam','Renavam'],['km','KM total']].map(([k,l])=>k && <div key={k} className="space-y-2"><Label htmlFor={k}>{l}</Label><Input id={k} inputMode={k==='km'||k==='ano_fabricacao'?'numeric':'text'} value={dados[k]??''} onChange={e=>alterar(k,k==='km'||k==='ano_fabricacao'?somenteNumeros(e.target.value):e.target.value)}/></div>)}
    {([['cambio','Câmbio',['Manual','Automático']],['retrovisor','Retrovisor',['Manual','Elétrico']],['vidros','Vidros',['Manual','Elétrico']]] as const).map(([k,l,ops])=><div key={k} className="space-y-2"><Label htmlFor={k}>{l}</Label><select id={k} className="field-select" value={dados[k]??''} onChange={e=>alterar(k,e.target.value)}><option value="">Selecione</option>{ops.map(o=><option key={o}>{o}</option>)}</select></div>)}
    {([['valor_fipe','Valor de tabela FIPE'],['valor_venda','Valor de venda']] as const).map(([k,l])=><div key={k} className="space-y-2"><Label htmlFor={k}>{l}</Label><div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span><Input id={k} inputMode="numeric" placeholder="0,00" className="pl-9" value={dados[k]??''} onChange={e=>alterar(k,mascaraMoeda(e.target.value))}/></div></div>)}
   </div><div className="space-y-2"><Label htmlFor="observacoes">Observações</Label><Textarea id="observacoes" value={dados['observacoes']??''} onChange={e=>alterar('observacoes',e.target.value)}/></div>
   <Button size="lg" disabled={enviando} type="submit">{enviando?'Confirmando…':'Confirmar cadastro'}<ArrowRight size={18}/></Button>
  </form>
 </main>;
}
