import { useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { LockKeyhole, ArrowRight, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { login } from "@/lib/external.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CampoSenha } from "@/components/CampoSenha";
import { RecuperarSenha } from "./RecuperarSenha";
import frota from "@/assets/frota-login.asset.json";

// Entrada no sistema: usada na página inicial e antes de um novo pedido. Contas novas são criadas só por administradores.
export function Entrar({ aviso }: { aviso?: string }) {
  const [email, setEmail] = useState(""); const [senha, setSenha] = useState(""); const [busy, setBusy] = useState(false);
  const [recuperando, setRecuperando] = useState(false);
  const entrar = useServerFn(login); const router = useRouter(); const qc = useQueryClient();
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      await entrar({ data: { email, senha } }); setSenha("");
      await qc.invalidateQueries({ queryKey: ["sessao"] }); await router.invalidate();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível entrar."); }
    finally { setBusy(false); }
  }
  return <main className="relative isolate flex min-h-[calc(100svh-4.5rem)] items-center overflow-hidden px-4 py-10 sm:px-8 sm:py-16">
    <img src={frota.url} alt="Frota com carros de diferentes tipos reunidos" width={1792} height={1008} fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover object-left" />
    <div className="login-backdrop absolute inset-0 -z-10" />
    <div className="mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-20">
      <section className="hidden max-w-xl text-primary-foreground sm:block">
        <span className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/30 bg-primary-foreground/10 px-3 py-1.5 text-xs font-medium tracking-wide"><ShieldCheck size={15} />VISTORIA ONLINE</span>
        <h2 className="mt-6 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Seu veículo.<br />Cada detalhe em dia.</h2>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-primary-foreground/85 sm:text-base">Solicite suas fotos e acompanhe cada etapa do serviço em um só lugar.</p>
      </section>
      <section aria-label="Acesso à Vistoria Online" className="login-panel w-full max-w-lg rounded-2xl border border-border/80 bg-card/75 p-6 backdrop-blur-xl sm:p-9 lg:max-w-none">
        <span className="mb-5 inline-flex size-12 items-center justify-center rounded-xl bg-accent text-primary"><LockKeyhole size={24} /></span>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Bem-vindo de volta</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Entrar na sua conta</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Acesse seus pedidos e acompanhe suas entregas.</p>
        {aviso && <p className="mt-4 rounded-lg bg-accent p-3 text-sm text-accent-foreground">{aviso}</p>}
        {recuperando ? <RecuperarSenha emailInicial={email} voltar={() => setRecuperando(false)} /> : <><form onSubmit={enviar} className="mt-7 space-y-5">
          <div className="space-y-2"><Label htmlFor="email">E-mail</Label><Input id="email" type="email" maxLength={254} className="h-11 bg-background/70" placeholder="seu@email.com" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="senha">Senha</Label><CampoSenha id="senha" className="h-11 bg-background/70" placeholder="Sua senha" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></div>
          <Button className="w-full" size="lg" disabled={busy}>{busy ? "Aguarde…" : "Entrar"}<ArrowRight size={17} /></Button>
        </form><Button type="button" variant="link" className="mt-3 w-full" onClick={() => setRecuperando(true)}>Esqueci minha senha</Button></>}
        <div className="mt-7 border-t pt-5"><p className="text-center text-xs leading-relaxed text-muted-foreground">Ainda não tem acesso?<br /><span className="font-medium text-foreground">Peça a sua conta ao administrador.</span></p></div>
      </section>
    </div>
  </main>;
}
