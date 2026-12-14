import { queryOptions } from "@tanstack/react-query";
import { listar, obter, session, listarUsuarios, listarContas } from "./external.functions";
export const vistoriasQuery = () => queryOptions({ queryKey: ["vistorias"], queryFn: () => listar() });
export const vistoriaQuery = (id: string) => queryOptions({ queryKey: ["vistorias", id], queryFn: () => obter({ data: { id } }) });
export function dataHora(value: string) { return new Date(value).toLocaleString("pt-BR", { timeZone: "America/Cuiaba" }); }
export const sessaoQuery = () => queryOptions({ queryKey: ["sessao"], queryFn: () => session() });
export const usuariosQuery = () => queryOptions({ queryKey: ["usuarios"], queryFn: () => listarUsuarios() });
export const contasQuery = () => queryOptions({ queryKey: ["contas"], queryFn: () => listarContas() });
/** Conta de administrador: serviço antigo não informa o tipo e continua valendo como administrador. */
export function ehAdmin(sessao: { admin?: boolean | undefined } | null | undefined): boolean { return !!sessao && sessao.admin !== false; }
