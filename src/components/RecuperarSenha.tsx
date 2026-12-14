import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { solicitarCodigo, verificarCodigo, recuperarSenha } from "@/lib/external.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CampoSenha } from "./CampoSenha";

export function RecuperarSenha({ emailInicial, voltar }: { emailInicial: string; voltar: () => void }) {
  const [email, setEmail] = useState(emailInicial);
  const [codigo, setCodigo] = useState("");
  const [token, setToken] = useState("");
  const [senha, setSenha] = useState("");
  const [repetir, setRepetir] = useState("");
  const [etapa, setEtapa] = useState<"email" | "codigo" | "senha" | "fim">("email");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const solicitar = useServerFn(solicitarCodigo);
  const verificar = useServerFn(verificarCodigo);
  const salvar = useServerFn(recuperarSenha);
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setErro(""); setOcupado(true);
    try {
      if (etapa === "email") { await solicitar({ data: { email } }); setEtapa("codigo"); }
      else if (etapa === "codigo") { const resposta = await verificar({ data: { email, codigo } }); setToken(resposta.token); setCodigo(""); setEtapa("senha"); }
      else if (etapa === "senha") {
        if (senha !== repetir) throw new Error("As senhas não são iguais.");
        await salvar({ data: { token, senha } }); setToken(""); setSenha(""); setRepetir(""); setEtapa("fim");
      }
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível recuperar o acesso."); }
    finally { setOcupado(false); }
  }
  return <section className="mt-6 space-y-4" aria-label="Recuperar acesso">
    <h2 className="text-xl font-semibold">Recuperar senha</h2>
    {etapa === "fim" ? <p role="status">Senha alterada. Entre com seu e-mail e a nova senha.</p> : <form onSubmit={enviar} className="space-y-4">
      {etapa === "email" && <div className="space-y-2"><Label htmlFor="recuperar-email">E-mail cadastrado</Label><Input id="recuperar-email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={e => setEmail(e.target.value)} /></div>}
      {etapa === "codigo" && <><p className="text-sm text-muted-foreground">Se houver uma conta cadastrada, você receberá um código válido por 10 minutos. Confira também o spam.</p><div className="space-y-2"><Label htmlFor="recuperar-codigo">Código de confirmação</Label><Input id="recuperar-codigo" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required value={codigo} onChange={e => setCodigo(e.target.value.replace(/\D/g, ""))} /></div></>}
      {etapa === "senha" && <><div className="space-y-2"><Label htmlFor="recuperar-senha">Nova senha</Label><CampoSenha id="recuperar-senha" autoComplete="new-password" minLength={6} maxLength={128} required value={senha} onChange={e => setSenha(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="recuperar-repetir">Confirmar nova senha</Label><CampoSenha id="recuperar-repetir" autoComplete="new-password" minLength={6} maxLength={128} required value={repetir} onChange={e => setRepetir(e.target.value)} /></div></>}
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <Button className="w-full" disabled={ocupado}>{ocupado ? "Aguarde…" : etapa === "email" ? "Enviar código" : etapa === "codigo" ? "Confirmar código" : "Salvar nova senha"}</Button>
    </form>}
    <Button type="button" variant="outline" className="w-full" disabled={ocupado} onClick={voltar}>Voltar para entrar</Button>
  </section>;
}