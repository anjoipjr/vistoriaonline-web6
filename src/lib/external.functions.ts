import { createServerFn } from "@tanstack/react-start";
import { getCookie, setCookie, deleteCookie, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { readServiceResponse } from "./service-response";
import { sessionCookieOptions } from "./session-cookie";
import { paraBase64 } from "./base64";

// Chama index.php direto: o servidor final é Nginx e ignora as regras de reescrita.
function endpoint(base: string) {
  const clean = base.replace(/\/$/, "");
  return clean.endsWith(".php") ? clean : `${clean}/index.php`;
}

// Preenchida por external(), que sempre roda antes de montar os links dos arquivos.
let origemApi = "https://localhost";

async function external(path: string, options: RequestInit = {}, authenticated = true) {
  const { url: base, key } = (await import("./conexao.server")).conexao();
  if (base.startsWith("https://")) origemApi = new URL(base).origin;
  if (!base || !key || !base.startsWith("https://")) throw new Error("A conexão com o banco externo ainda não foi configurada.");
  const headers = new Headers(options.headers);
  headers.set("X-API-Key", key);
  if (authenticated) {
    const token = getCookie("vistoria_session");
    if (!token) throw new Error("Faça login para continuar.");
    headers.set("Authorization", `Bearer ${token}`);
  }
  setResponseHeader("Cache-Control", "no-store");
  const response = await fetch(`${endpoint(base)}?r=${encodeURIComponent(path)}`, { ...options, headers, redirect: "manual", signal: AbortSignal.timeout(30000) });
  await readServiceResponse(response.clone());
  return response;
}
export const session = createServerFn({ method: "GET" }).handler(async () => {
  if (!getCookie("vistoria_session")) return null;
  try { return z.object({ usuario: z.string(), email: z.string().nullable().optional(), admin: z.boolean().optional(), tipo: z.string().optional() }).parse(await (await external("/auth/me")).json()); }
  catch { deleteCookie("vistoria_session", sessionCookieOptions); return null; }
});
export const login = createServerFn({ method: "POST" }).inputValidator((value) => z.object({ email: z.string().trim().toLowerCase().email().max(254), senha: z.string().min(1).max(128) }).parse(value)).handler(async ({ data }) => {
  const result = z.object({ token: z.string().min(20).max(4096) }).parse(await (await external("/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, usuario: data.email }) }, false)).json());
  setCookie("vistoria_session", result.token, { ...sessionCookieOptions, maxAge: 28800 });
  return { ok: true };
});
// Cadastro público: a conta fica aguardando a aprovação de um administrador e não abre sessão.
export const cadastrarConta = createServerFn({ method: "POST" }).inputValidator((value) => z.object({ email: z.string().trim().toLowerCase().email().max(254), senha: z.string().min(6).max(128) }).parse(value)).handler(async ({ data }) => {
  await external("/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }, false);
  return { ok: true };
});
export const logout = createServerFn({ method: "POST" }).handler(async () => {
  try { await external("/auth/logout", { method: "POST" }); } finally { deleteCookie("vistoria_session", sessionCookieOptions); }
  return { ok: true };
});
const fotoSchema = z.object({ id: z.string().optional(), url: z.string(), uploaded_at: z.string(), updated_at: z.string(), metadados: z.boolean().optional() });
const documentoSchema = z.object({ id: z.string(), url: z.string(), created_at: z.string() });
// Pedido de fotos: posições pagas (feitas ou quitadas), as que estão em produção, a cobrança em aberto (com o PIX)
// e o pedido já pago, com o prazo de entrega.
const itemPedidoSchema = z.object({ foto: z.string(), tipo: z.enum(["principal", "adicional", "atualizacao"]), valor: z.string() });
const pedidoSchema = z.object({
  pagas: z.array(z.string()), em_producao: z.array(z.string()).optional(),
  pendente: z.object({ id: z.string(), fotos: z.array(z.string()), itens: z.array(itemPedidoSchema).optional(), quantidade: z.number(), total: z.string(), pix: z.string().nullable(), created_at: z.string(), informado_em: z.string().nullish() }).nullable(),
  andamento: z.object({ id: z.string(), fotos: z.array(z.string()), itens: z.array(itemPedidoSchema).optional(), quantidade: z.number(), total: z.string(), status: z.string(), pago_em: z.string().nullable(), prazo_em: z.string().nullable(), finalizado_em: z.string().nullish() }).nullish(),
});
export type Pedido = z.infer<typeof pedidoSchema>;
const vistoriaSchema = z.object({ id: z.string(), placa: z.string(), marca: z.string(), modelo: z.string(), ano_fabricacao: z.string().nullable(), ano: z.string().nullable(), cor: z.string().nullable(), chassi: z.string().nullable(), renavam: z.string().nullable(), combustivel: z.string().nullable(), km: z.string().nullable(), cambio: z.string().nullable(), retrovisor: z.string().nullable(), vidros: z.string().nullable(), observacoes: z.string().nullable(), valor_fipe: z.string().nullish(), valor_venda: z.string().nullish(), documento_url: z.string().optional(), documentos: z.array(documentoSchema).optional(), historico: z.record(z.string(), z.array(fotoSchema)).optional(), ocultas: z.array(z.string()).optional(), link_publico: z.string().nullish(), link_expira_em: z.string().nullish(), analise: z.string().nullish(), pedido: pedidoSchema.optional(), responsavel_id: z.string().nullish(), responsavel: z.string().nullish(), dono: z.string().nullish(), created_at: z.string(), updated_at: z.string(), fotos: z.record(z.string(), fotoSchema) });
const dadosVeiculoSchema = z.object({ placa: z.string().min(7).max(8), marca: z.string().min(1).max(80), modelo: z.string().min(1).max(150), km: z.string().regex(/^\d*$/).max(15).optional(), valor_fipe: z.string().regex(/^(\d{1,10}(\.\d{1,2})?)?$/).optional(), valor_venda: z.string().regex(/^(\d{1,10}(\.\d{1,2})?)?$/).optional() }).passthrough();
export type DadosVeiculo = Record<string, string>;
export type Vistoria = z.infer<typeof vistoriaSchema>;
// Links de arquivos vêm relativos ao PHP; aqui eles apontam para o servidor do serviço.
function absoluto(v: Vistoria): Vistoria {
  const origin = origemApi;
  const fix = (u: string) => (u.startsWith("/") ? origin + u : u);
  const fixFotos = <T extends { url: string }>(list: T[]) => list.map((f) => ({ ...f, url: fix(f.url) }));
  return {
    ...v,
    ...(v.documento_url ? { documento_url: fix(v.documento_url) } : {}),
    ...(v.documentos ? { documentos: fixFotos(v.documentos) } : {}),
    ...(v.historico ? { historico: Object.fromEntries(Object.entries(v.historico).map(([k, l]) => [k, fixFotos(l)])) } : {}),
    fotos: Object.fromEntries(Object.entries(v.fotos).map(([k, f]) => [k, { ...f, url: fix(f.url) }])),
  };
}
export const listar = createServerFn({ method: "GET" }).handler(async () => z.array(vistoriaSchema).max(100).parse(await (await external("/vistorias")).json()).map(absoluto));
export const obter = createServerFn({ method: "GET" }).inputValidator((v) => z.object({ id: z.string().uuid() }).parse(v)).handler(async ({ data }) => absoluto(vistoriaSchema.parse(await (await external(`/vistorias/${data.id}`)).json())));
export const cadastrar = createServerFn({ method: "POST" }).inputValidator((v) => { if (!(v instanceof FormData)) throw new Error("Dados inválidos."); return v; }).handler(async ({ data }) => {
  const documento = data.get("documento");
  // O CRLV é opcional no cadastro; quando vem, precisa ser um PDF válido.
  if (documento === null || (documento instanceof File && documento.size === 0)) data.delete("documento");
  else if (!(documento instanceof File) || documento.type !== "application/pdf" || documento.size > 10485760) throw new Error("Envie um CRLV em PDF de até 10 MB.");
  const campos = dadosVeiculoSchema.parse(JSON.parse(String(data.get("dados"))));
  data.set("dados", JSON.stringify(campos));
  return z.object({ id: z.string().uuid() }).parse(await (await external("/vistorias", { method: "POST", body: data })).json());
});
export const atualizar = createServerFn({ method: "POST" }).inputValidator((value) => z.object({ id: z.string().uuid(), dados: dadosVeiculoSchema }).parse(value)).handler(async ({ data }) => {
  return vistoriaSchema.parse(await (await external(`/vistorias/${data.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data.dados) })).json());
});
export const excluir = createServerFn({ method: "POST" }).inputValidator((value) => z.object({ id: z.string().uuid() }).parse(value)).handler(async ({ data }) => {
  return z.object({ ok: z.literal(true) }).parse(await (await external(`/vistorias/${data.id}`, { method: "DELETE" })).json());
});
export const enviarFoto = createServerFn({ method: "POST" }).inputValidator((v) => { if (!(v instanceof FormData)) throw new Error("Dados inválidos."); return v; }).handler(async ({ data }) => {
  const id = z.string().uuid().parse(data.get("id"));
  const posicao = z.string().regex(/^[a-z-]+$/).parse(data.get("posicao"));
  const { POSICOES } = await import("./fotos");
  if (!POSICOES.some((p) => p.key === posicao)) throw new Error("Posição inválida.");
  const file = data.get("foto");
  if (!(file instanceof File) || !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10485760) throw new Error("Envie JPG, PNG ou WebP de até 10 MB.");
  return z.object({ ok: z.literal(true) }).parse(await (await external(`/vistorias/${id}/fotos/${posicao}`, { method: "POST", body: data })).json());
});
export const excluirFoto = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid(), posicao: z.string().regex(/^[a-z-]+$/), fotoId: z.string().uuid() }).parse(v)).handler(async ({ data }) => {
  return z.object({ ok: z.literal(true) }).parse(await (await external(`/vistorias/${data.id}/fotos/${data.posicao}/${data.fotoId}`, { method: "DELETE" })).json());
});
export const excluirDocumento = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid(), documentoId: z.string().uuid() }).parse(v)).handler(async ({ data }) => {
  return z.object({ ok: z.literal(true) }).parse(await (await external(`/vistorias/${data.id}/documentos/${data.documentoId}`, { method: "DELETE" })).json());
});
export const salvarOcultas = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid(), ocultas: z.array(z.string().max(50)).max(50) }).parse(v)).handler(async ({ data }) => {
  return z.object({ ok: z.literal(true) }).parse(await (await external(`/vistorias/${data.id}/fotos/ocultas`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ocultas: data.ocultas }) })).json());
});
export const trocarDocumento = createServerFn({ method: "POST" }).inputValidator((v) => { if (!(v instanceof FormData)) throw new Error("Dados inválidos."); return v; }).handler(async ({ data }) => {
  const id = z.string().uuid().parse(data.get("id"));
  const documento = data.get("documento");
  if (!(documento instanceof File) || documento.type !== "application/pdf" || documento.size > 10485760) throw new Error("Envie um CRLV em PDF de até 10 MB.");
  return z.object({ ok: z.literal(true) }).parse(await (await external(`/vistorias/${id}/documento`, { method: "POST", body: data })).json());
});
// O PDF chega à tela por aqui: o navegador não consegue ler o arquivo direto do outro servidor.
export const lerDocumento = createServerFn({ method: "GET" }).inputValidator((v) => z.object({ id: z.string().uuid(), documentoId: z.string().uuid().optional() }).parse(v)).handler(async ({ data }) => {
  const v = absoluto(vistoriaSchema.parse(await (await external(`/vistorias/${data.id}`)).json()));
  const url = data.documentoId ? v.documentos?.find((d) => d.id === data.documentoId)?.url : v.documento_url;
  if (!url) throw new Error("Documento não encontrado.");
  const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error("Não foi possível abrir o documento.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > 10485760 || paraBase64(bytes.subarray(0, 4)) !== "JVBERg==") throw new Error("O arquivo salvo não é um PDF válido.");
  return { base64: paraBase64(bytes) };
});

// Fotos chegam à tela de metadados por aqui: o navegador não lê o arquivo direto do outro servidor.
export const lerFoto = createServerFn({ method: "GET" }).inputValidator((v) => z.object({ id: z.string().uuid(), posicao: z.string().regex(/^[a-z-]+$/), fotoId: z.string().uuid().optional() }).parse(v)).handler(async ({ data }) => {
  const v = absoluto(vistoriaSchema.parse(await (await external(`/vistorias/${data.id}`)).json()));
  const foto = data.fotoId ? v.historico?.[data.posicao]?.find((f) => f.id === data.fotoId) : v.fotos[data.posicao];
  if (!foto?.url) throw new Error("Foto não encontrada.");
  const response = await fetch(foto.url, { redirect: "manual", signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error("Não foi possível abrir a foto.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > 10485760) throw new Error("Foto grande demais.");
  return { base64: paraBase64(bytes) };
});

// Link público por carro: o dono cria/troca ou desativa; qualquer pessoa com o código só lê.
const tokenSchema = z.string().regex(/^[a-f0-9]{48}$/);
// O link vale 24 horas; o administrador pode escolher de 1 a 7 dias.
export const criarLinkPublico = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid(), dias: z.number().int().min(1).max(7).optional() }).parse(v)).handler(async ({ data }) => {
  return z.object({ token: tokenSchema }).parse(await (await external(`/vistorias/${data.id}/link-publico`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dias: data.dias ?? 1 }) })).json());
});
export const desativarLinkPublico = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid() }).parse(v)).handler(async ({ data }) => {
  await external(`/vistorias/${data.id}/link-publico`, { method: "DELETE" });
  return { ok: true };
});
export const obterPublico = createServerFn({ method: "GET" }).inputValidator((v) => z.object({ token: tokenSchema }).parse(v)).handler(async ({ data }) => {
  return absoluto(vistoriaSchema.parse(await (await external(`/publico/${data.token}`, {}, false)).json()));
});
export const lerDocumentoPublico = createServerFn({ method: "GET" }).inputValidator((v) => z.object({ token: tokenSchema }).parse(v)).handler(async ({ data }) => {
  const v = absoluto(vistoriaSchema.parse(await (await external(`/publico/${data.token}`, {}, false)).json()));
  const url = v.documentos?.[0]?.url ?? v.documento_url;
  if (!url) throw new Error("Documento não encontrado.");
  const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error("Não foi possível abrir o documento.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > 10485760 || paraBase64(bytes.subarray(0, 4)) !== "JVBERg==") throw new Error("O arquivo salvo não é um PDF válido.");
  return { base64: paraBase64(bytes) };
});

// Independent complete CRLV imports, private to the authenticated external account.
export const importarCrlv = createServerFn({ method: "POST" }).inputValidator((v) => {
  if (!(v instanceof FormData)) throw new Error("Dados inválidos.");
  const file = v.get("documento");
  if (!(file instanceof File) || file.type !== "application/pdf" || file.size === 0 || file.size > 10485760) throw new Error("Envie um CRLV em PDF de até 10 MB.");
  return v;
}).handler(async ({ data }) => {
  const { crlvDadosSchema } = await import("./pdf-crlv");
  data.set("campos", JSON.stringify(crlvDadosSchema.parse(JSON.parse(String(data.get("campos"))))));
  z.string().max(2000000).parse(data.get("qr_imagem")); z.string().max(20000).parse(data.get("qr_texto"));
  return z.object({ id: z.string().uuid() }).parse(await (await external("/crlv", { method: "POST", body: data })).json());
});
export const obterCrlv = createServerFn({ method: "GET" }).inputValidator(v => z.object({ id: z.string().uuid() }).parse(v)).handler(async ({ data }) => {
  const { crlvImportacaoSchema } = await import("./pdf-crlv");
  return crlvImportacaoSchema.parse(await (await external(`/crlv/${data.id}`)).json());
});
export const listarCrlv = createServerFn({ method: "GET" }).handler(async () => z.array(z.object({ id: z.string().uuid(), nome_arquivo: z.string(), placa: z.string(), created_at: z.string() })).parse(await (await external("/crlv")).json()));

// Perfil: a pessoa troca a própria senha informando a atual.
export const alterarSenha = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ atual: z.string().min(1).max(128), nova: z.string().min(6).max(128) }).parse(v)).handler(async ({ data }) => {
  await external("/auth/senha", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  return { ok: true };
});
// Pedido de fotos: o serviço calcula o preço de cada foto e devolve a cobrança em aberto.
export const criarPedido = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid(), fotos: z.array(z.string().regex(/^[a-z-]+$/).max(50)).min(1).max(50) }).parse(v)).handler(async ({ data }) => {
  return pedidoSchema.parse(await (await external(`/vistorias/${data.id}/pedido`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fotos: data.fotos }) })).json());
});
// Só administradores: baixa manual do pagamento, lista de responsáveis e escolha do responsável.
export const confirmarPagamento = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid() }).parse(v)).handler(async ({ data }) => {
  await external(`/vistorias/${data.id}/pedido/pago`, { method: "POST" });
  return { ok: true };
});
export const listarUsuarios = createServerFn({ method: "GET" }).handler(async () => z.array(z.object({ id: z.string(), usuario: z.string() })).max(500).parse(await (await external("/usuarios")).json()));
export const definirResponsavel = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid(), usuarioId: z.string().uuid().nullable() }).parse(v)).handler(async ({ data }) => {
  await external(`/vistorias/${data.id}/responsavel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usuario_id: data.usuarioId }) });
  return { ok: true };
});
const idSchema = z.object({ id: z.string().uuid() });
const jsonPost = (body: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
// "Já paguei": quem pediu avisa; o administrador confere e confirma.
export const informarPagamento = createServerFn({ method: "POST" }).inputValidator((v) => idSchema.parse(v)).handler(async ({ data }) => {
  await external(`/vistorias/${data.id}/pedido/informar`, { method: "POST" });
  return { ok: true };
});
// Só administradores: encerra o pedido em produção e libera o link público.
export const finalizarPedido = createServerFn({ method: "POST" }).inputValidator((v) => idSchema.parse(v)).handler(async ({ data }) => {
  await external(`/vistorias/${data.id}/pedido/finalizar`, { method: "POST" });
  return { ok: true };
});
// Controle do próprio cliente depois do pedido finalizado.
export const definirAnalise = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid(), status: z.enum(["pre_analise", "em_analise", "aprovado"]) }).parse(v)).handler(async ({ data }) => {
  await external(`/vistorias/${data.id}/analise`, jsonPost({ status: data.status }));
  return { ok: true };
});
// Contas: só administradores veem, criam, mudam o tipo e definem senha nova.
const tipoContaSchema = z.enum(["admin", "cliente"]);
export const listarContas = createServerFn({ method: "GET" }).handler(async () => z.array(z.object({ id: z.string(), usuario: z.string(), email: z.string().nullable().optional(), tipo: z.string(), aprovado: z.boolean().optional(), created_at: z.string() })).max(500).parse(await (await external("/contas")).json()));
export const criarConta = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ email: z.string().trim().toLowerCase().email().max(254), senha: z.string().min(6).max(128), tipo: tipoContaSchema }).parse(v)).handler(async ({ data }) => {
  await external("/contas", jsonPost(data));
  return { ok: true };
});
export const decidirCadastro = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid(), aprovar: z.boolean() }).parse(v)).handler(async ({ data }) => {
  await external(`/contas/${data.id}/${data.aprovar ? "aprovar" : "recusar"}`, { method: "POST" });
  return { ok: true };
});
export const mudarTipoConta = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid(), tipo: tipoContaSchema }).parse(v)).handler(async ({ data }) => {
  await external(`/contas/${data.id}/tipo`, jsonPost({ tipo: data.tipo }));
  return { ok: true };
});
export const redefinirSenhaConta = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid(), senha: z.string().min(6).max(128) }).parse(v)).handler(async ({ data }) => {
  await external(`/contas/${data.id}/senha`, jsonPost({ senha: data.senha }));
  return { ok: true };
});

export const solicitarCodigo = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ email: z.string().trim().toLowerCase().email().max(254) }).parse(v)).handler(async ({ data }) => { await external("/auth/recuperar", jsonPost(data), false); return { ok: true }; });
export const verificarCodigo = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ email: z.string().trim().toLowerCase().email().max(254), codigo: z.string().regex(/^[0-9]{6}$/) }).parse(v)).handler(async ({ data }) => z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }).parse(await (await external("/auth/verificar-codigo", jsonPost(data), false)).json()));
export const recuperarSenha = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), senha: z.string().min(6).max(128) }).parse(v)).handler(async ({ data }) => { await external("/auth/redefinir", jsonPost(data), false); return { ok: true }; });
export const definirEmailConta = createServerFn({ method: "POST" }).inputValidator((v) => z.object({ id: z.string().uuid(), email: z.string().trim().toLowerCase().email().max(254) }).parse(v)).handler(async ({ data }) => { await external(`/contas/${data.id}/email`, jsonPost({ email: data.email })); return { ok: true }; });
