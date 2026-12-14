import { createFileRoute, Link } from "@tanstack/react-router";
import { formatarMoeda } from "@/lib/moeda";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { session, excluir } from "@/lib/external.functions";
import { Entrar } from "@/components/Entrar";
import { SeloPago } from "@/components/SeloPago";
import { vistoriasQuery, dataHora } from "@/lib/vistorias";
import { PRINCIPAIS, adicionaisAtivas, progressoPrincipais, progressoAdicionais, progressoFotos, statusFotos } from "@/lib/fotos";
import { REFERENCIAS } from "@/lib/referencias";
import { Button } from "@/components/ui/button";
import { useConfirmar } from "@/components/Confirmar";
import { LinkPublico } from "@/components/LinkPublico";
export const Route = createFileRoute("/")({ head:()=>({meta:[{title:"Carros cadastrados — Vistoria Online"},{name:"description",content:"Acesso restrito às vistorias e progresso dos veículos."},{property:"og:title",content:"Carros cadastrados — Vistoria Online"},{property:"og:description",content:"Controle de veículos, fotos e atualizações."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary"}]}), loader:()=>session(), component: Index });
function Index(){const usuario=Route.useLoaderData(); return usuario?<Lista usuario={usuario.usuario} admin={usuario.admin!==false}/>:<Entrar/>;}
// Duas barras por carro: principais (0–100%) e, abaixo, as adicionais que ficaram no carro (100–200%).
function Andamento({fotos,ocultas}:{fotos:Record<string,unknown>;ocultas:string[]}){
 const ativas=adicionaisAtivas(fotos,ocultas);const pPrin=progressoPrincipais(fotos);const pAdic=progressoAdicionais(fotos,ocultas);
 const linha=(rotulo:string,feitas:number,total:number,valor:number,cor:string)=><div><div className="mb-1 flex justify-between gap-3 text-xs text-muted-foreground"><span>{rotulo}</span><span>{feitas}/{total} fotos</span></div><div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={rotulo} aria-valuenow={valor} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full transition-all" style={{width:`${valor}%`,background:cor}}/></div></div>;
 return <div className="space-y-2">{linha('Principais',PRINCIPAIS.filter(k=>fotos[k]).length,PRINCIPAIS.length,pPrin,'var(--success)')}{ativas.length>0&&linha('Adicionais',ativas.filter(k=>fotos[k]).length,ativas.length,pAdic,`color-mix(in oklch, var(--success-strong) ${pAdic}%, var(--success))`)}</div>;
}
// Clientes veem os próprios pedidos, sem editar nem excluir; administradores veem também os pedidos dos clientes.
function Lista({usuario,admin}:{usuario:string;admin:boolean}){
 const {data}=useSuspenseQuery(vistoriasQuery());const apagar=useServerFn(excluir);const qc=useQueryClient();const [excluindo,setExcluindo]=useState('');const {confirmar,dialogo}=useConfirmar();
 async function confirmarExclusao(id:string,placa:string){
  if(!await confirmar({titulo:`Excluir o carro ${placa}?`,texto:'O cadastro, o CRLV e todas as fotos serão apagados do servidor.',confirmar:'Excluir carro'}))return;
  setExcluindo(id);
  try{await apagar({data:{id}});qc.removeQueries({queryKey:['vistorias',id]});await qc.invalidateQueries({queryKey:['vistorias']});toast.success('Carro, documento e fotos excluídos.');}
  catch(e){toast.error(e instanceof Error?e.message:'Não foi possível excluir o carro.');}
  finally{setExcluindo('');}
 }
 return <main className="mx-auto max-w-7xl px-4 py-6 sm:py-10"><div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:mb-8"><div className="min-w-0"><p className="truncate text-sm text-muted-foreground">{usuario}</p><h1 className="font-display text-2xl font-bold uppercase sm:text-4xl">{admin?"Carros cadastrados":"Meus pedidos"}</h1></div><Button asChild><Link to="/nova"><Plus size={18}/>{admin?"Novo carro":"Novo pedido"}</Link></Button></div>{!data.length?<p className="border-y py-12 text-muted-foreground">{admin?"Nenhum carro cadastrado.":"Você ainda não fez nenhum pedido."}</p>:<ul className="grid gap-3 lg:grid-cols-3 lg:gap-4">{data.map(v=><li key={v.id} className="overflow-hidden rounded-lg border bg-card lg:flex lg:flex-col transition-colors focus-within:border-primary hover:border-primary"><Link to={admin?"/vistoria/$id":"/pedido/$id"} params={{id:v.id}} className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 p-4 pb-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:p-5 sm:pb-3 lg:flex-1 lg:grid-cols-1 lg:content-start lg:p-4 lg:pb-3"><img src={v.fotos["diagonal-fd"]?.url||REFERENCIAS["diagonal-fd"]} alt={v.fotos["diagonal-fd"]?`Foto do carro ${v.placa}`:"Sem foto ainda"} loading="lazy" className={`h-[4.5rem] w-full rounded-md object-cover sm:row-span-2 sm:h-24 lg:row-span-1 lg:h-auto lg:aspect-[3/2] ${v.fotos["diagonal-fd"]?"":"opacity-70 grayscale"}`}/><div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1"><div><span className="font-mono text-xl font-bold">{v.placa}</span><p className="text-sm text-muted-foreground">{[`${v.marca} ${v.modelo}`,v.ano].filter(Boolean).join(" · ")}</p>{v.valor_venda&&<p className="mt-0.5 text-sm font-bold">{formatarMoeda(v.valor_venda)}</p>}</div><span className="text-sm font-semibold">{statusFotos(v.fotos)} · {progressoFotos(v.fotos,v.ocultas)}%</span></div><div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2 lg:col-start-1"><Andamento fotos={v.fotos} ocultas={v.ocultas??[]}/><div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground"><span>Cadastro: {dataHora(v.created_at)}</span><span>Atualização: {dataHora(v.updated_at)}</span></div>{v.pedido&&<div className="mt-2 flex flex-wrap items-center gap-2 text-xs">{v.pedido.pendente?<span className="rounded-full border border-yellow-500/60 bg-yellow-400/20 px-2 py-0.5 font-semibold">Pagamento pendente · {formatarMoeda(v.pedido.pendente.total)}</span>:v.pedido.pagas.length>0&&<SeloPago/>}{admin&&v.dono&&v.dono!==usuario&&<span className="text-muted-foreground">Pedido de {v.dono}</span>}{admin&&v.dono!==usuario&&<span className="text-muted-foreground">{v.responsavel?`Responsável: ${v.responsavel}`:"Sem responsável"}</span>}</div>}</div></Link>{admin&&<div className="grid grid-cols-2 gap-2 px-4 pb-4 sm:flex sm:justify-end sm:px-5 lg:grid lg:grid-cols-3 lg:px-4"><div className="col-span-2 grid sm:contents lg:col-span-1 lg:grid"><LinkPublico id={v.id} placa={v.placa} token={v.link_publico}/></div><Button asChild variant="outline" size="sm"><Link to="/editar/$id" params={{id:v.id}}><Pencil size={16}/>Editar</Link></Button><Button variant="outline" size="sm" className="hover:border-destructive hover:bg-destructive hover:text-destructive-foreground" disabled={excluindo===v.id} onClick={()=>void confirmarExclusao(v.id,v.placa)}><Trash2 size={16}/>{excluindo===v.id?'Excluindo…':'Excluir'}</Button></div>}</li>)}</ul>}{dialogo}</main>;
}
