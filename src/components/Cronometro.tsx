import { useEffect, useState } from "react";
import { tempoRestante } from "@/lib/pedido";

// Contagem regressiva até o prazo de entrega; só aparece depois que a tela carrega no navegador.
export function Cronometro({ ate, className = "" }: { ate: string; className?: string }) {
  const [agora, setAgora] = useState<number | null>(null);
  useEffect(() => { setAgora(Date.now()); const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t); }, []);
  const texto = agora === null ? "--:--:--" : tempoRestante(ate, agora) || "Prazo encerrado";
  return <span role="timer" aria-label="Tempo restante para a entrega" className={`tabular-nums ${className}`}>{texto}</span>;
}
