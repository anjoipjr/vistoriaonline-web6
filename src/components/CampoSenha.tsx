import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";

// Campo de senha com o olho para mostrar e esconder o que foi digitado.
export function CampoSenha(props: Omit<React.ComponentProps<typeof Input>, "type">) {
  const [ver, setVer] = useState(false);
  return <div className="relative">
    <Input {...props} type={ver ? "text" : "password"} className={`pr-11 ${props.className ?? ""}`} />
    <button type="button" aria-label={ver ? "Esconder senha" : "Mostrar senha"} aria-pressed={ver} onClick={() => setVer((v) => !v)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground">{ver ? <EyeOff size={18} /> : <Eye size={18} />}</button>
  </div>;
}
