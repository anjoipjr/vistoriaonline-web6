import { useCallback, useRef, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";

type Pedido = { titulo: string; texto: string; confirmar?: string; irreversivel?: boolean };
// Alerta no visual do app no lugar do aviso do navegador; devolve true quando a pessoa confirma.
export function useConfirmar() {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const resolver = useRef<(ok: boolean) => void>(() => {});
  const confirmar = useCallback((p: Pedido) => new Promise<boolean>((resolve) => { resolver.current = resolve; setPedido(p); }), []);
  const fechar = (ok: boolean) => { resolver.current(ok); resolver.current = () => {}; setPedido(null); };
  const irreversivel = pedido?.irreversivel ?? true;
  const dialogo = (
    <AlertDialog open={!!pedido} onOpenChange={(aberto) => { if (!aberto) fechar(false); }}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="mb-1 flex size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive sm:mx-0"><TriangleAlert size={22} /></div>
          <AlertDialogTitle>{pedido?.titulo}</AlertDialogTitle>
          <AlertDialogDescription>{pedido?.texto}</AlertDialogDescription>
          {irreversivel && <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">Esta ação é irreversível e não pode ser desfeita.</p>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => fechar(false)}>Cancelar</AlertDialogCancel>
          <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={() => fechar(true)}>{pedido?.confirmar ?? "Excluir"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { confirmar, dialogo };
}
