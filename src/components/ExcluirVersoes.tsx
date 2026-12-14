import { useState } from "react";
import { Trash2 } from "lucide-react";
import { dataHora } from "@/lib/vistorias";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type Versao = { id?: string; url: string; data: string; metadados?: boolean };
// Janela da lixeira: lista as versões da foto com data e hora para escolher quais apagar.
export function ExcluirVersoes({ titulo, versoes, inicial, ocupado, fechar, excluir }: { titulo: string; versoes: Versao[]; inicial: number; ocupado: boolean; fechar: () => void; excluir: (lista: Versao[]) => void }) {
  const [sel, setSel] = useState<string[]>(() => { const id = versoes[inicial]?.id; return id ? [id] : []; });
  const apagaveis = versoes.flatMap((v) => (v.id ? [v.id] : []));
  const todas = sel.length === versoes.length;
  return <Dialog open onOpenChange={(a) => { if (!a && !ocupado) fechar(); }}>
    <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
      <DialogHeader><DialogTitle>Excluir versões · {titulo}</DialogTitle><DialogDescription>Marque as versões que deseja apagar do servidor.</DialogDescription></DialogHeader>
      {versoes.length > 1 && <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={ocupado} onClick={() => setSel(apagaveis)}>Selecionar todas</Button><Button size="sm" variant="ghost" disabled={ocupado} onClick={() => setSel([])}>Limpar seleção</Button></div>}
      <ul className="space-y-2">{versoes.map((v, i) => { const on = !!v.id && sel.includes(v.id); return <li key={v.id ?? v.url}><label className={`grid cursor-pointer grid-cols-[auto_5rem_minmax(0,1fr)] items-center gap-3 rounded-lg border p-2 ${on ? "border-destructive bg-destructive/5" : ""}`}>
        <input type="checkbox" aria-label={`Versão ${versoes.length - i}, enviada em ${dataHora(v.data)}`} className="size-4 accent-[var(--destructive)]" disabled={ocupado || !v.id} checked={on} onChange={() => { const id = v.id; if (id) setSel(on ? sel.filter((k) => k !== id) : [...sel, id]); }} />
        <img src={v.url} alt="" loading="lazy" className="aspect-[3/2] w-20 rounded-md object-cover" />
        <span className="min-w-0 text-sm"><strong className="block">Versão {versoes.length - i}{i === 0 ? " · atual" : ""}</strong><span className="block text-xs text-muted-foreground">Enviada em {dataHora(v.data)}</span>{v.metadados && <span className="mt-1 inline-block rounded-full bg-success px-2 py-0.5 text-[0.65rem] font-semibold text-success-foreground">Com metadados</span>}</span></label></li>; })}</ul>
      <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">Esta ação é irreversível e não pode ser desfeita.{todas ? " O card volta a mostrar a foto modelo." : ""}</p>
      <DialogFooter className="items-center gap-2"><span role="status" className="text-xs text-muted-foreground sm:mr-auto">{sel.length} de {versoes.length} {sel.length === 1 ? "selecionada" : "selecionadas"}</span><Button variant="outline" disabled={ocupado} onClick={fechar}>Cancelar</Button><Button variant="destructive" disabled={ocupado || !sel.length} onClick={() => excluir(versoes.filter((v) => v.id && sel.includes(v.id)))}><Trash2 size={16} />{ocupado ? "Excluindo…" : sel.length > 1 ? `Excluir ${sel.length} versões` : "Excluir versão"}</Button></DialogFooter>
    </DialogContent></Dialog>;
}
