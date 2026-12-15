import type { Vistoria, Pedido } from '../src/lib/external.functions';
import { readServiceResponse } from '../src/lib/service-response';
import { paraBase64 } from '../src/lib/base64';
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers); headers.set('X-Requested-With', 'VistoriaAutos');
  const response = await fetch(`/api/index.php?r=${encodeURIComponent(path)}`, { ...options, headers, credentials: 'same-origin', cache: 'no-store' });
  return readServiceResponse(response) as Promise<T>;
}
export async function session(): Promise<{ usuario: string; email?: string | null; admin?: boolean; tipo?: string } | null> {
  try { return await request('/auth/me'); } catch { return null; }
}
export async function login({ data }: { data: { email: string; senha: string } }): Promise<{ ok: boolean }> {
  return request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, usuario: data.email }) });
}
export async function cadastrarConta({ data }: { data: { email: string; senha: string } }): Promise<{ ok: boolean }> {
  await request('/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); return { ok: true };
}
export async function logout(): Promise<{ ok: boolean }> { return request('/auth/logout', { method: 'POST' }); }
export async function listar(): Promise<Vistoria[]> { return request('/vistorias'); }
export async function obter({ data }: { data: { id: string } }): Promise<Vistoria> { return request(`/vistorias/${encodeURIComponent(data.id)}`); }
export async function cadastrar({ data }: { data: FormData }): Promise<{ id: string }> { return request('/vistorias', { method: 'POST', body: data }); }
export async function atualizar({ data }: { data: { id: string; dados: Record<string, string> } }): Promise<Vistoria> {
  return request(`/vistorias/${encodeURIComponent(data.id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data.dados) });
}
export async function excluir({ data }: { data: { id: string } }): Promise<{ ok: true }> {
  return request(`/vistorias/${encodeURIComponent(data.id)}`, { method: 'DELETE' });
}
export async function enviarFoto({ data }: { data: FormData }): Promise<{ ok: true }> {
  return request(`/vistorias/${encodeURIComponent(String(data.get('id')))}/fotos/${encodeURIComponent(String(data.get('posicao')))}`, { method: 'POST', body: data });
}
export async function excluirFoto({ data }: { data: { id: string; posicao: string; fotoId: string } }): Promise<{ ok: true }> {
  return request(`/vistorias/${encodeURIComponent(data.id)}/fotos/${encodeURIComponent(data.posicao)}/${encodeURIComponent(data.fotoId)}`, { method: 'DELETE' });
}
export async function excluirDocumento({ data }: { data: { id: string; documentoId: string } }): Promise<{ ok: true }> {
  return request(`/vistorias/${encodeURIComponent(data.id)}/documentos/${encodeURIComponent(data.documentoId)}`, { method: 'DELETE' });
}
export async function salvarOcultas({ data }: { data: { id: string; ocultas: string[] } }): Promise<{ ok: true }> {
  return request(`/vistorias/${encodeURIComponent(data.id)}/fotos/ocultas`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ocultas: data.ocultas }) });
}
export async function trocarDocumento({ data }: { data: FormData }): Promise<{ ok: true }> {
  return request(`/vistorias/${encodeURIComponent(String(data.get('id')))}/documento`, { method: 'POST', body: data });
}
export async function lerDocumento({ data }: { data: { id: string; documentoId?: string } }): Promise<{ base64: string }> {
  const v = await obter({ data: { id: data.id } });
  const url = data.documentoId ? v.documentos?.find((d) => d.id === data.documentoId)?.url : v.documento_url;
  if (!url) throw new Error('Documento não encontrado.');
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw new Error('Não foi possível abrir o documento.');
  return { base64: paraBase64(new Uint8Array(await response.arrayBuffer())) };
}
export async function lerFoto({ data }: { data: { id: string; posicao: string; fotoId?: string } }): Promise<{ base64: string }> {
  const v = await obter({ data: { id: data.id } });
  const foto = data.fotoId ? v.historico?.[data.posicao]?.find((f) => f.id === data.fotoId) : v.fotos[data.posicao];
  if (!foto?.url) throw new Error('Foto não encontrada.');
  const response = await fetch(foto.url, { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw new Error('Não foi possível abrir a foto.');
  return { base64: paraBase64(new Uint8Array(await response.arrayBuffer())) };
}
export async function criarLinkPublico({ data }: { data: { id: string; dias?: number } }): Promise<{ token: string }> {
  return request(`/vistorias/${encodeURIComponent(data.id)}/link-publico`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dias: data.dias ?? 1 }) });
}
export async function desativarLinkPublico({ data }: { data: { id: string } }): Promise<{ ok: true }> {
  await request(`/vistorias/${encodeURIComponent(data.id)}/link-publico`, { method: 'DELETE' }); return { ok: true };
}
export async function obterPublico({ data }: { data: { token: string } }): Promise<Vistoria> { return request(`/publico/${encodeURIComponent(data.token)}`); }
export async function lerDocumentoPublico({ data }: { data: { token: string } }): Promise<{ base64: string }> {
  const v = await obterPublico({ data });
  const url = v.documentos?.[0]?.url ?? v.documento_url;
  if (!url) throw new Error('Documento não encontrado.');
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw new Error('Não foi possível abrir o documento.');
  return { base64: paraBase64(new Uint8Array(await response.arrayBuffer())) };
}

export async function importarCrlv({ data }: { data: FormData }): Promise<{ id: string }> { return request('/crlv', { method: 'POST', body: data }); }
export async function obterCrlv({ data }: { data: { id: string } }): Promise<import('../src/lib/pdf-crlv').ImportacaoCrlv> { return request(`/crlv/${encodeURIComponent(data.id)}`); }
export async function listarCrlv(): Promise<{id:string;nome_arquivo:string;placa:string;created_at:string}[]> { return request('/crlv'); }
const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
export async function alterarSenha({ data }: { data: { atual: string; nova: string } }): Promise<{ ok: boolean }> { await request('/auth/senha', json(data)); return { ok: true }; }
export async function criarPedido({ data }: { data: { id: string; fotos: string[] } }): Promise<Pedido> { return request(`/vistorias/${encodeURIComponent(data.id)}/pedido`, json({ fotos: data.fotos })); }
export async function confirmarPagamento({ data }: { data: { id: string } }): Promise<{ ok: boolean }> { await request(`/vistorias/${encodeURIComponent(data.id)}/pedido/pago`, { method: 'POST' }); return { ok: true }; }
export async function listarUsuarios(): Promise<{ id: string; usuario: string }[]> { return request('/usuarios'); }
export async function definirResponsavel({ data }: { data: { id: string; usuarioId: string | null } }): Promise<{ ok: boolean }> { await request(`/vistorias/${encodeURIComponent(data.id)}/responsavel`, json({ usuario_id: data.usuarioId })); return { ok: true }; }
const ok = async (path: string, init: RequestInit = { method: 'POST' }): Promise<{ ok: boolean }> => { await request(path, init); return { ok: true }; };
export async function informarPagamento({ data }: { data: { id: string } }): Promise<{ ok: boolean }> { return ok(`/vistorias/${encodeURIComponent(data.id)}/pedido/informar`); }
export async function finalizarPedido({ data }: { data: { id: string } }): Promise<{ ok: boolean }> { return ok(`/vistorias/${encodeURIComponent(data.id)}/pedido/finalizar`); }
export async function definirAnalise({ data }: { data: { id: string; status: 'pre_analise' | 'em_analise' | 'aprovado' } }): Promise<{ ok: boolean }> { return ok(`/vistorias/${encodeURIComponent(data.id)}/analise`, json({ status: data.status })); }
export async function listarContas(): Promise<{ id: string; usuario: string; email?: string | null; tipo: string; aprovado?: boolean; created_at: string }[]> { return request('/contas'); }
export async function decidirCadastro({ data }: { data: { id: string; aprovar: boolean } }): Promise<{ ok: boolean }> { return ok(`/contas/${encodeURIComponent(data.id)}/${data.aprovar ? 'aprovar' : 'recusar'}`); }
export async function criarConta({ data }: { data: { email: string; senha: string; tipo: 'admin' | 'cliente' } }): Promise<{ ok: boolean }> { return ok('/contas', json(data)); }
export async function mudarTipoConta({ data }: { data: { id: string; tipo: 'admin' | 'cliente' } }): Promise<{ ok: boolean }> { return ok(`/contas/${encodeURIComponent(data.id)}/tipo`, json({ tipo: data.tipo })); }
export async function redefinirSenhaConta({ data }: { data: { id: string; senha: string } }): Promise<{ ok: boolean }> { return ok(`/contas/${encodeURIComponent(data.id)}/senha`, json({ senha: data.senha })); }

export async function solicitarCodigo({ data }: { data: { email: string } }): Promise<{ ok: boolean }> { return ok('/auth/recuperar', json(data)); }
export async function verificarCodigo({ data }: { data: { email: string; codigo: string } }): Promise<{ token: string }> { return request('/auth/verificar-codigo', json(data)); }
export async function recuperarSenha({ data }: { data: { token: string; senha: string } }): Promise<{ ok: boolean }> { return ok('/auth/redefinir', json(data)); }
export async function definirEmailConta({ data }: { data: { id: string; email: string } }): Promise<{ ok: boolean }> { return ok(`/contas/${encodeURIComponent(data.id)}/email`, json({ email: data.email })); }
