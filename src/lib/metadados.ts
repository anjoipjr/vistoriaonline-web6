// Regras dos metadados novos: horários em sequência e presets de celulares.
export type Celular = { id: string; nome: string; make: string; model: string; software: string; fNumber: [number, number]; focal: [number, number]; focal35: number; lente: string; iso: number[] };
export const CELULARES: Celular[] = [
  { id: "iphone-15-pro", nome: "iPhone 15 Pro", make: "Apple", model: "iPhone 15 Pro", software: "17.5.1", fNumber: [178, 100], focal: [6765, 1000], focal35: 24, lente: "iPhone 15 Pro back triple camera 6.765mm f/1.78", iso: [50, 64, 80, 100] },
  { id: "iphone-14", nome: "iPhone 14", make: "Apple", model: "iPhone 14", software: "17.4.1", fNumber: [15, 10], focal: [57, 10], focal35: 26, lente: "iPhone 14 back dual wide camera 5.7mm f/1.5", iso: [50, 64, 80, 125] },
  { id: "iphone-13", nome: "iPhone 13", make: "Apple", model: "iPhone 13", software: "17.3", fNumber: [16, 10], focal: [51, 10], focal35: 26, lente: "iPhone 13 back dual wide camera 5.1mm f/1.6", iso: [50, 64, 100, 125] },
  { id: "galaxy-s24-ultra", nome: "Samsung Galaxy S24 Ultra", make: "samsung", model: "SM-S928B", software: "S928BXXU1AXB5", fNumber: [17, 10], focal: [63, 10], focal35: 23, lente: "Samsung Wide Camera", iso: [50, 80, 100, 125] },
  { id: "galaxy-s23", nome: "Samsung Galaxy S23", make: "samsung", model: "SM-S911B", software: "S911BXXS3BWK5", fNumber: [18, 10], focal: [54, 10], focal35: 23, lente: "Samsung Wide Camera", iso: [50, 64, 100, 160] },
  { id: "galaxy-a54", nome: "Samsung Galaxy A54", make: "samsung", model: "SM-A546E", software: "A546EXXS6BXA1", fNumber: [18, 10], focal: [55, 10], focal35: 26, lente: "Samsung Wide Camera", iso: [64, 100, 125, 200] },
  { id: "moto-g84", nome: "Motorola Moto G84", make: "motorola", model: "moto g84 5G", software: "U1TCS34.40-41", fNumber: [188, 100], focal: [553, 100], focal35: 26, lente: "motorola main camera", iso: [100, 125, 160, 200] },
  { id: "redmi-note-13", nome: "Xiaomi Redmi Note 13", make: "Xiaomi", model: "23129RAA4G", software: "V14.0.6.0.UNGMIXM", fNumber: [175, 100], focal: [56, 10], focal35: 25, lente: "Xiaomi main camera", iso: [100, 125, 160, 250] },
];

const doisDig = (n: number) => String(n).padStart(2, "0");
// "2026-12-11T09:30" → horários EXIF ("2026:12:11 09:30:00"), um por foto,
// cada um de 30 s a 2 min depois do anterior, com intervalos variados. rand devolve um número em [0, 1).
export function horarios(inicio: string, quantidade: number, rand: () => number = Math.random): string[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(inicio);
  if (!m) throw new Error("Informe a data e a hora em que as fotos foram tiradas.");
  let t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] ?? 0));
  const lista: string[] = [];
  for (let i = 0; i < quantidade; i++) {
    if (i > 0) t += (30 + Math.min(90, Math.floor(rand() * 91))) * 1000;
    const d = new Date(t);
    lista.push(`${d.getUTCFullYear()}:${doisDig(d.getUTCMonth() + 1)}:${doisDig(d.getUTCDate())} ${doisDig(d.getUTCHours())}:${doisDig(d.getUTCMinutes())}:${doisDig(d.getUTCSeconds())}`);
  }
  return lista;
}
// Coordenada decimal → graus, minutos e segundos no formato racional do EXIF.
export function paraGms(valor: number): [[number, number], [number, number], [number, number]] {
  const abs = Math.abs(valor); const g = Math.floor(abs); const minTotal = (abs - g) * 60; const mi = Math.floor(minTotal);
  return [[g, 1], [mi, 1], [Math.round((minTotal - mi) * 60 * 100), 100]];
}
