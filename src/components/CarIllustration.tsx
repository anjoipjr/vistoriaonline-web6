import type { Vista } from "@/lib/fotos";

const S = { fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const H = "var(--primary)";

function Side({ plate, flip }: { plate?: boolean; flip?: boolean }) {
  return (
    <g transform={flip ? "translate(200 0) scale(-1 1)" : undefined}>
      <path {...S} d="M20 82 L24 64 Q30 58 46 56 L66 38 Q72 34 82 34 L130 34 Q140 34 148 42 L162 56 Q180 58 182 66 L184 82 Z" />
      <path {...S} d="M72 56 L84 40 L104 40 L104 56 Z M112 40 L134 40 Q140 40 146 48 L152 56 L112 56 Z" />
      <circle {...S} cx="56" cy="84" r="13" /><circle {...S} cx="150" cy="84" r="13" />
      {plate && <rect x="176" y="64" width="12" height="16" rx="2" fill={H} />}
    </g>
  );
}
function Front({ rear }: { rear?: boolean }) {
  return (
    <g>
      <path {...S} d="M40 96 L40 64 Q42 54 56 50 L70 30 Q74 26 82 26 L118 26 Q126 26 130 30 L144 50 Q158 54 160 64 L160 96 Z" />
      <path {...S} d="M72 50 L80 34 L120 34 L128 50 Z" />
      {rear ? <><rect {...S} x="46" y="62" width="20" height="8" /><rect {...S} x="134" y="62" width="20" height="8" /></>
        : <><circle {...S} cx="58" cy="66" r="7" /><circle {...S} cx="142" cy="66" r="7" /></>}
      <rect x="82" y="74" width="36" height="12" rx="2" fill={H} />
      <path {...S} d="M44 96 L44 106 M156 96 L156 106" />
    </g>
  );
}
function Top({ wheel }: { wheel: "de" | "dd" | "td" | "te" }) {
  const pos = { de: [62, 92], dd: [62, 28], td: [146, 28], te: [146, 92] }[wheel];
  return (
    <g>
      {[[62, 28], [62, 92], [146, 92], [146, 28]].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={(x ?? 0) - 13} y={(y ?? 0) - 7} width="26" height="14" rx="4"
          fill={x === pos[0] && y === pos[1] ? H : "currentColor"} />
      ))}
      <rect {...S} x="30" y="30" width="150" height="60" rx="22" />
      <path {...S} d="M76 36 Q70 60 76 84 M130 36 Q136 60 130 84" />
      <text x="20" y="64" fontSize="10" fill="currentColor">▶</text>
    </g>
  );
}
function Tire() {
  return <g><circle {...S} cx="100" cy="60" r="44" /><circle {...S} cx="100" cy="60" r="24" />
    <path {...S} d="M100 36 L100 84 M76 60 L124 60" /></g>;
}

export function CarIllustration({ vista, className }: { vista: Vista; className?: string }) {
  let c: React.ReactNode;
  switch (vista) {
    case "vistoriador": c = <><Front /><circle cx="100" cy="40" r="10" fill={H} /><path d="M84 92 Q84 56 100 54 Q116 56 116 92 Z" fill={H} /></>; break;
    case "frente": c = <Front />; break;
    case "traseira": c = <Front rear />; break;
    case "lateral-d": c = <Side />; break;
    case "lateral-d-placa": c = <Side plate />; break;
    case "lateral-e": c = <Side flip />; break;
    case "lateral-e-placa": c = <Side flip plate />; break;
    case "painel": c = <g><path {...S} d="M20 90 Q100 10 180 90" /><circle {...S} cx="70" cy="70" r="22" /><circle {...S} cx="130" cy="70" r="22" />
      <rect x="82" y="82" width="36" height="14" rx="2" fill={H} /><text x="86" y="93" fontSize="10" fill="var(--primary-foreground)">000.000</text></g>; break;
    case "cambio": c = <g><rect {...S} x="70" y="80" width="60" height="26" rx="6" /><path {...S} d="M100 80 L100 36" /><circle cx="100" cy="30" r="12" fill={H} /></g>; break;
    case "retrovisor": c = <g><path {...S} d="M60 70 L90 60" /><path d="M90 40 Q150 30 150 60 Q150 86 96 82 Z" fill={H} opacity=".85" /></g>; break;
    case "parabrisa": c = <g><path {...S} d="M20 100 L44 24 L156 24 L180 100 Z" /><path {...S} d="M90 100 L100 60 L110 100" /><circle {...S} cx="70" cy="104" r="14" /></g>; break;
    case "vidros": c = <g><rect {...S} x="40" y="30" width="120" height="60" rx="8" /><rect x="60" y="48" width="30" height="24" rx="4" fill={H} /><rect x="110" y="48" width="30" height="24" rx="4" fill={H} /></g>; break;
    case "chassi": c = <g><rect {...S} x="20" y="40" width="160" height="40" rx="4" /><text x="30" y="66" fontSize="14" fontFamily="monospace" fill={H}>9BG•••••••••••••</text></g>; break;
    case "chassi-vidro": c = <g><path {...S} d="M20 100 L50 20 L180 20 L180 100 Z" /><rect x="130" y="80" width="44" height="14" fill={H} /></g>; break;
    case "estepe": c = <g><path {...S} d="M20 30 L180 30 L170 104 L30 104 Z" /><circle cx="100" cy="68" r="30" fill="none" stroke={H} strokeWidth="10" /></g>; break;
    case "medida-pneu": c = <g><Tire /><text x="68" y="20" fontSize="12" fill={H}>185/65 R15</text></g>; break;
    case "pneu-de": c = <Top wheel="de" />; break;
    case "pneu-dd": c = <Top wheel="dd" />; break;
    case "pneu-td": c = <Top wheel="td" />; break;
    case "pneu-te": c = <Top wheel="te" />; break;
    case "motor": c = <g><path {...S} d="M30 40 L170 40 L180 104 L20 104 Z" /><rect x="66" y="56" width="68" height="34" rx="4" fill={H} /><path {...S} d="M30 40 L60 10 L140 10 L170 40" /></g>; break;
  }
  return <svg viewBox="0 0 200 120" className={className} role="img" aria-label={`Posição: ${vista}`}>{c}</svg>;
}
