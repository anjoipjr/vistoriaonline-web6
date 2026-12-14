import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, ExternalLink, Link2, Link2Off, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { criarLinkPublico, desativarLinkPublico } from "@/lib/external.functions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useConfirmar } from "@/components/Confirmar";

// Link público de um carro: criar, copiar, trocar e desativar.
export function LinkPublico({ id, placa, token, rotulo }: { id: string; placa: string; token: string | null | undefined; rotulo?: string }) {
  const criar = useServerFn(criarLinkPublico); const desativar = useServerFn(desativarLinkPublico);
  const qc = useQueryClient(); const router = useRouter(); const [busy, setBusy] = useState(false);
  const { confirmar, dialogo } = useConfirmar();
  const [dias, setDias] = useState(1);
  const endereco = (t: string) => new URL(router.history.createHref(router.buildLocation({ to: "/publico/$token", params: { token: t } }).href), window.location.href).toString();
  async function rodar(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await fn(); await qc.invalidateQueries({ queryKey: ["vistorias"] }); toast.success(ok); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível concluir."); }
    finally { setBusy(false); }
  }
  async function copiar(t: string) {
    try { await navigator.clipboard.writeText(endereco(t)); toast.success("Link copiado."); }
    catch { toast.error("Não foi possível copiar. Selecione o link e copie."); }
  }
  return <>
    <Dialog>
      <DialogTrigger asChild><Button variant="outline" size="sm" className={token ? "border-success text-success" : ""}><Link2 size={16} />{rotulo ?? (token ? "Link ativo" : "Link público")}</Button></DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Link público · {placa}</DialogTitle><DialogDescription>Quem tiver o link vê o carro, as fotos mais recentes, o CRLV atual e o andamento, sem poder editar nem excluir. A foto da placa não aparece.</DialogDescription></DialogHeader>
        <label className="text-sm">Validade do link<select aria-label="Validade do link" className="field-select mt-1" value={dias} onChange={e => setDias(Number(e.target.value))}>{[1,2,3,4,5,6,7].map(n => <option key={n} value={n}>{n === 1 ? "24 horas" : `${n} dias`}</option>)}</select></label>
        {token ? <div className="space-y-3">
          <input readOnly aria-label="Endereço do link público" value={endereco(token)} onFocus={(e) => e.currentTarget.select()} className="w-full rounded-md border bg-muted/50 px-3 py-2 font-mono text-xs" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Button size="sm" onClick={() => void copiar(token)}><Copy size={16} />Copiar</Button>
            <Button asChild size="sm" variant="outline"><a href={endereco(token)} target="_blank" rel="noreferrer"><ExternalLink size={16} />Abrir</a></Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={async () => { if (await confirmar({ titulo: "Trocar o link?", texto: "O link atual deixa de funcionar e um novo é criado.", confirmar: "Trocar link" })) void rodar(() => criar({ data: { id, dias } }), "Novo link criado."); }}><RefreshCw size={16} />Trocar</Button>
            <Button size="sm" variant="outline" className="hover:border-destructive hover:bg-destructive hover:text-destructive-foreground" disabled={busy} onClick={async () => { if (await confirmar({ titulo: "Desativar o link?", texto: "Quem tiver o link não conseguirá mais ver este carro.", confirmar: "Desativar" })) void rodar(() => desativar({ data: { id } }), "Link desativado."); }}><Link2Off size={16} />Desativar</Button>
          </div>
        </div> : <Button disabled={busy} onClick={() => void rodar(() => criar({ data: { id, dias } }), "Link público criado.")}><Link2 size={16} />{busy ? "Criando…" : "Criar link público"}</Button>}
      </DialogContent>
    </Dialog>
    {dialogo}
  </>;
}

// Quadro da tela do carro: QR Code, copiar link e selos de 100%.
export function PainelLink({ id, placa, token, pPrin, pAdic, temAdic }: { id: string; placa: string; token: string | null | undefined; pPrin: number; pAdic: number; temAdic: boolean }) {
  const router = useRouter(); const [url, setUrl] = useState("");
  useEffect(() => { setUrl(token ? new URL(router.history.createHref(router.buildLocation({ to: "/publico/$token", params: { token } }).href), window.location.href).toString() : ""); }, [token, router]);
  async function copiar() {
    try { await navigator.clipboard.writeText(url); toast.success("Link copiado."); }
    catch { toast.error("Não foi possível copiar."); }
  }
  const Selo = ({ rotulo, ok }: { rotulo: string; ok: boolean }) => <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${ok ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground"}`}>{ok && <Check size={12} strokeWidth={3.5} />}{rotulo} {ok ? "100%" : "pendente"}</span>;
  return <div className="flex flex-col items-center gap-2 p-3 text-center">
    <div className="flex flex-wrap justify-center gap-1"><Selo rotulo="Principais" ok={pPrin >= 100} />{temAdic && <Selo rotulo="Adicionais" ok={pAdic >= 100} />}</div>
    {token ? <>
      {url ? <a href={url} target="_blank" rel="noreferrer" aria-label="Abrir página pública" className="rounded-md bg-white p-2"><QRCodeSVG value={url} size={112} /></a> : <div className="size-32 rounded-md bg-muted" />}
      <div className="grid w-full grid-cols-2 gap-2"><Button size="sm" onClick={() => void copiar()} disabled={!url}><Copy size={16} />Copiar</Button><LinkPublico id={id} placa={placa} token={token} rotulo="Opções" /></div>
    </> : <><p className="text-xs text-muted-foreground">Crie um link para compartilhar este carro.</p><LinkPublico id={id} placa={placa} token={token} /></>}
  </div>;
}
