import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Eraser } from "lucide-react";
import { lerFoto, enviarFoto } from "@/lib/external.functions";
import { deBase64 } from "@/lib/base64";
import type { PosicaoFoto } from "@/lib/fotos";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export type FotoMeta = { p: PosicaoFoto; url: string; metadados: boolean };
// Apaga os metadados das fotos escolhidas: cada uma ganha uma versão nova, limpa, e a anterior fica no histórico.
export function ApagarMetadados({ id, fotos }: { id: string; fotos: FotoMeta[] }) {
  const ler = useServerFn(lerFoto); const subir = useServerFn(enviarFoto); const qc = useQueryClient();
  const [aberto, setAberto] = useState(false); const [sel, setSel] = useState<string[]>([]); const [feitas, setFeitas] = useState(-1);
  const ocupado = feitas >= 0;
  const comMeta = fotos.filter((f) => f.metadados).map((f) => f.p.key);
  function abrir(a: boolean) { if (ocupado) return; if (a) setSel(comMeta); setAberto(a); }
  async function aplicar() {
    const lista = fotos.filter((f) => sel.includes(f.p.key)); if (!lista.length) return;
    setFeitas(0); let ok = 0;
    try {
      const { limpar } = await import("@/lib/metadados-imagem");
      for (const f of lista) {
        const { base64 } = await ler({ data: { id, posicao: f.p.key } });
        const { dataUrl } = await limpar(base64);
        const form = new FormData(); form.set("id", id); form.set("posicao", f.p.key); form.set("metadados", "0");
        form.set("foto", new File([deBase64(dataUrl.slice(dataUrl.indexOf(",") + 1)).slice().buffer], `${f.p.key}.jpg`, { type: "image/jpeg" }));
        await subir({ data: form }); ok++; setFeitas(ok);
      }
      toast.success(ok === 1 ? "Metadados apagados de 1 foto." : `Metadados apagados de ${ok} fotos.`); setAberto(false);
    } catch (e) { toast.error(`${e instanceof Error ? e.message : "Não foi possível apagar os metadados."}${ok ? ` ${ok} de ${lista.length} fotos foram limpas.` : ""}`); }
    finally { await qc.invalidateQueries({ queryKey: ["vistorias"] }); setFeitas(-1); }
  }
  return <Dialog open={aberto} onOpenChange={abrir}>
    <DialogTrigger asChild><Button variant="outline" size="sm" disabled={!fotos.length} title={fotos.length ? "Escolher fotos e apagar os metadados" : "Este carro ainda não tem fotos enviadas"}><Eraser size={16} />Apagar metadados</Button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
      <DialogHeader><DialogTitle>Apagar metadados</DialogTitle><DialogDescription>Escolha as fotos. Cada uma ganha uma versão nova sem aparelho, data e localização; a versão anterior continua no histórico. Sem metadados, a foto deixa de ter download no link público.</DialogDescription></DialogHeader>
      <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={ocupado} onClick={() => setSel(fotos.map((f) => f.p.key))}>Selecionar todas</Button><Button size="sm" variant="outline" disabled={ocupado || !comMeta.length} onClick={() => setSel(comMeta)}>Só as com metadados</Button><Button size="sm" variant="ghost" disabled={ocupado} onClick={() => setSel([])}>Limpar seleção</Button></div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{fotos.map((f) => { const on = sel.includes(f.p.key); return <li key={f.p.key}><label className={`relative block cursor-pointer overflow-hidden rounded-lg border ${on ? "border-primary ring-2 ring-primary" : ""}`}><img src={f.url} alt="" loading="lazy" className="aspect-[3/2] w-full object-cover" />{f.metadados && <span className="absolute left-1.5 top-1.5 rounded-full bg-success px-2 py-0.5 text-[0.65rem] font-semibold text-success-foreground">Com metadados</span>}<span className="flex items-center gap-2 p-2 text-xs font-medium"><input type="checkbox" aria-label={f.p.titulo} className="size-4 shrink-0 accent-[var(--primary)]" disabled={ocupado} checked={on} onChange={() => setSel(on ? sel.filter((k) => k !== f.p.key) : [...sel, f.p.key])} /><span className="min-w-0 truncate">{f.p.titulo}</span></span></label></li>; })}</ul>
      <DialogFooter className="items-center gap-2"><span role="status" className="text-xs text-muted-foreground sm:mr-auto">{ocupado ? `Apagando… ${feitas} de ${sel.length}` : `${sel.length} ${sel.length === 1 ? "foto selecionada" : "fotos selecionadas"}`}</span><Button variant="outline" disabled={ocupado} onClick={() => setAberto(false)}>Cancelar</Button><Button variant="destructive" disabled={ocupado || !sel.length} onClick={() => void aplicar()}><Eraser size={16} />{ocupado ? "Apagando…" : "Apagar dos selecionados"}</Button></DialogFooter>
    </DialogContent></Dialog>;
}
