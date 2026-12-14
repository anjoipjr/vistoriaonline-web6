import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { excluirFoto } from "@/lib/external.functions";
import { dataHora } from "@/lib/vistorias";
import type { PosicaoFoto } from "@/lib/fotos";
import type { Versao } from "@/components/ExcluirVersoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export type GrupoVersoes = { p: PosicaoFoto; versoes: Versao[] };
type Item = { chave: string; posicao: string; fotoId: string; antiga: boolean; metadados: boolean };
// Apaga de uma vez versões de várias fotos: lista todas as fotos do carro com suas versões, data e hora.
export function ApagarVersoes({ id, grupos }: { id: string; grupos: GrupoVersoes[] }) {
  const apagar = useServerFn(excluirFoto); const qc = useQueryClient();
  const [aberto, setAberto] = useState(false); const [sel, setSel] = useState<string[]>([]); const [feitas, setFeitas] = useState(-1);
  const ocupado = feitas >= 0;
  const itens: Item[] = grupos.flatMap((g) => g.versoes.flatMap((v, i) => (v.id ? [{ chave: `${g.p.key}/${v.id}`, posicao: g.p.key, fotoId: v.id, antiga: i > 0, metadados: !!v.metadados }] : [])));
  const chaves = (f: (i: Item) => boolean) => itens.filter(f).map((i) => i.chave);
  const antigas = chaves((i) => i.antiga); const comMeta = chaves((i) => i.metadados); const semMeta = chaves((i) => !i.metadados);
  function abrir(a: boolean) { if (ocupado) return; if (a) setSel([]); setAberto(a); }
  async function aplicar() {
    const lista = itens.filter((i) => sel.includes(i.chave)); if (!lista.length) return;
    setFeitas(0); let ok = 0;
    try {
      for (const i of lista) { await apagar({ data: { id, posicao: i.posicao, fotoId: i.fotoId } }); ok++; setFeitas(ok); }
      toast.success(ok === 1 ? "Versão excluída." : `${ok} versões excluídas.`); setAberto(false);
    } catch (e) { toast.error(`${e instanceof Error ? e.message : "Não foi possível excluir."}${ok ? ` ${ok} de ${lista.length} foram excluídas.` : ""}`); }
    finally { await qc.invalidateQueries({ queryKey: ["vistorias"] }); setFeitas(-1); }
  }
  return <Dialog open={aberto} onOpenChange={abrir}>
    <DialogTrigger asChild><Button variant="outline" size="sm" disabled={!itens.length} title={itens.length ? "Escolher versões de várias fotos e excluir" : "Este carro ainda não tem fotos enviadas"}><Trash2 size={16} />Apagar versões</Button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] max-w-3xl overflow-y-auto">
      <DialogHeader><DialogTitle>Apagar versões</DialogTitle><DialogDescription>Marque as versões que deseja apagar do servidor, em quantas fotos quiser. Use os atalhos para marcar de uma vez.</DialogDescription></DialogHeader>
      <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={ocupado || !antigas.length} onClick={() => setSel(antigas)}>Só as antigas</Button><Button size="sm" variant="outline" disabled={ocupado || !comMeta.length} onClick={() => setSel(comMeta)}>Só as com metadados</Button><Button size="sm" variant="outline" disabled={ocupado || !semMeta.length} onClick={() => setSel(semMeta)}>Só as sem metadados</Button><Button size="sm" variant="outline" disabled={ocupado} onClick={() => setSel(itens.map((i) => i.chave))}>Selecionar todas</Button><Button size="sm" variant="ghost" disabled={ocupado} onClick={() => setSel([])}>Limpar seleção</Button></div>
      <div className="space-y-4">{grupos.filter((g) => g.versoes.some((v) => v.id)).map((g) => { const total = g.versoes.length; return <section key={g.p.key} aria-label={g.p.titulo}>
        <h3 className="mb-2 text-sm font-semibold">{g.p.titulo} <span className="font-normal text-muted-foreground">· {total} {total === 1 ? "versão" : "versões"}</span></h3>
        <ul className="grid gap-2 sm:grid-cols-2">{g.versoes.map((v, i) => { const chave = `${g.p.key}/${v.id ?? ""}`; const on = !!v.id && sel.includes(chave); return <li key={v.id ?? v.url}><label className={`grid cursor-pointer grid-cols-[auto_4.5rem_minmax(0,1fr)] items-center gap-3 rounded-lg border p-2 ${on ? "border-destructive bg-destructive/5" : ""}`}>
          <input type="checkbox" aria-label={`${g.p.titulo}, versão ${total - i}, enviada em ${dataHora(v.data)}`} className="size-4 accent-[var(--destructive)]" disabled={ocupado || !v.id} checked={on} onChange={() => { if (v.id) setSel(on ? sel.filter((k) => k !== chave) : [...sel, chave]); }} />
          <img src={v.url} alt="" loading="lazy" className="aspect-[3/2] w-[4.5rem] rounded-md object-cover" />
          <span className="min-w-0 text-sm"><strong className="block">Versão {total - i}{i === 0 ? " · atual" : ""}</strong><span className="block text-xs text-muted-foreground">{dataHora(v.data)}</span>{v.metadados && <span className="mt-1 inline-block rounded-full bg-success px-2 py-0.5 text-[0.65rem] font-semibold text-success-foreground">Com metadados</span>}</span></label></li>; })}</ul></section>; })}</div>
      <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">Esta ação é irreversível e não pode ser desfeita. A foto que ficar sem nenhuma versão volta a mostrar a foto modelo.</p>
      <DialogFooter className="items-center gap-2"><span role="status" className="text-xs text-muted-foreground sm:mr-auto">{ocupado ? `Excluindo… ${feitas} de ${sel.length}` : `${sel.length} de ${itens.length} ${sel.length === 1 ? "selecionada" : "selecionadas"}`}</span><Button variant="outline" disabled={ocupado} onClick={() => setAberto(false)}>Cancelar</Button><Button variant="destructive" disabled={ocupado || !sel.length} onClick={() => void aplicar()}><Trash2 size={16} />{ocupado ? "Excluindo…" : sel.length > 1 ? `Excluir ${sel.length} versões` : "Excluir versão"}</Button></DialogFooter>
    </DialogContent></Dialog>;
}
