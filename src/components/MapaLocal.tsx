// Mapa só no navegador (carregado com React.lazy): clique para marcar onde a foto foi tirada.
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Local } from "@/lib/metadados-imagem";

export default function MapaLocal({ valor, mudar }: { valor: Local | null; mudar: (l: Local) => void }) {
  const caixa = useRef<HTMLDivElement>(null); const mapa = useRef<L.Map | null>(null); const pino = useRef<L.CircleMarker | null>(null);
  const [busca, setBusca] = useState(""); const [erro, setErro] = useState("");
  const mudarRef = useRef(mudar); mudarRef.current = mudar;
  useEffect(() => {
    if (!caixa.current || mapa.current) return;
    const m = L.map(caixa.current).setView(valor ? [valor.lat, valor.lng] : [-15.6, -56.1], valor ? 16 : 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => mudarRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    mapa.current = m; return () => { m.remove(); mapa.current = null; pino.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const m = mapa.current; if (!m || !valor) return;
    if (pino.current) pino.current.setLatLng([valor.lat, valor.lng]);
    else pino.current = L.circleMarker([valor.lat, valor.lng], { radius: 9, color: "#fff", weight: 3, fillColor: "#16a34a", fillOpacity: 1 }).addTo(m);
  }, [valor]);
  async function procurar(e: React.FormEvent) {
    e.preventDefault(); setErro(""); if (!busca.trim()) return;
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(busca)}`);
      const lista = (await r.json()) as { lat: string; lon: string }[]; const achou = lista[0];
      if (!achou) { setErro("Endereço não encontrado. Tente outro nome ou clique no mapa."); return; }
      const l = { lat: Number(achou.lat), lng: Number(achou.lon) }; mapa.current?.setView([l.lat, l.lng], 17); mudar(l);
    } catch { setErro("Não foi possível buscar agora. Clique no mapa para marcar."); }
  }
  return <div className="space-y-2">
    <form onSubmit={procurar} className="flex gap-2"><Input aria-label="Buscar endereço" placeholder="Rua, bairro ou cidade" value={busca} onChange={(e) => setBusca(e.target.value)} /><Button type="submit" variant="outline">Buscar</Button></form>
    {erro && <p className="text-sm text-destructive">{erro}</p>}
    <div ref={caixa} data-testid="mapa" className="z-0 h-80 w-full overflow-hidden rounded-lg border" />
    <p className="text-xs text-muted-foreground">{valor ? `Marcado: ${valor.lat.toFixed(6)}, ${valor.lng.toFixed(6)}` : "Clique no mapa no lugar onde as fotos foram tiradas."}</p>
  </div>;
}
