// Só no navegador: limpa e grava EXIF em JPEG.
import type { Celular } from "./metadados";
import { paraGms } from "./metadados";
import { deBase64 } from "./base64";

function carregar(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, erro) => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => erro(new Error("Não foi possível ler a imagem.")); img.src = src; });
}
// Conta quantos campos de metadados a foto original tinha.
export async function contarMetadados(base64: string): Promise<number> {
  const piexif = (await import("piexifjs")).default;
  try { const d = piexif.load("data:image/jpeg;base64," + base64) as Record<string, unknown>; return Object.entries(d).reduce((n, [k, v]) => n + (k !== "thumbnail" && v && typeof v === "object" ? Object.keys(v).length : 0), 0); } catch { return 0; }
}
// Redesenha a foto: o JPEG novo sai sem nenhum metadado antigo.
export async function limpar(base64: string): Promise<{ dataUrl: string; largura: number; altura: number }> {
  const bytes = deBase64(base64); const url = URL.createObjectURL(new Blob([bytes.slice().buffer]));
  try {
    const img = await carregar(url); const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const ctx = c.getContext("2d"); if (!ctx) throw new Error("Navegador sem suporte a imagens.");
    ctx.drawImage(img, 0, 0); return { dataUrl: c.toDataURL("image/jpeg", 0.92), largura: c.width, altura: c.height };
  } finally { URL.revokeObjectURL(url); }
}
export type Local = { lat: number; lng: number };
export async function gravar(limpo: { dataUrl: string; largura: number; altura: number }, celular: Celular, horario: string, local: Local | null, iso: number): Promise<Blob> {
  const piexif = (await import("piexifjs")).default;
  const I = piexif.ImageIFD, E = piexif.ExifIFD, G = piexif.GPSIFD;
  const zero: Record<number, unknown> = { [I.Make]: celular.make, [I.Model]: celular.model, [I.Software]: celular.software, [I.DateTime]: horario, [I.Orientation]: 1, [I.XResolution]: [72, 1], [I.YResolution]: [72, 1], [I.ResolutionUnit]: 2 };
  const exif: Record<number, unknown> = { [E.DateTimeOriginal]: horario, [E.DateTimeDigitized]: horario, [E.FNumber]: celular.fNumber, [E.FocalLength]: celular.focal, [E.FocalLengthIn35mmFilm]: celular.focal35, [E.ISOSpeedRatings]: iso, [E.ExposureTime]: [1, 120 + Math.floor(Math.random() * 380)], [E.ExposureProgram]: 2, [E.MeteringMode]: 5, [E.Flash]: 16, [E.WhiteBalance]: 0, [E.ColorSpace]: 1, [E.PixelXDimension]: limpo.largura, [E.PixelYDimension]: limpo.altura, [E.LensMake]: celular.make, [E.LensModel]: celular.lente };
  const gps: Record<number, unknown> = {};
  if (local) {
    const [data, hora] = horario.split(" "); const [h, m, s] = (hora ?? "0:0:0").split(":").map(Number);
    Object.assign(gps, { [G.GPSVersionID]: [2, 3, 0, 0], [G.GPSLatitudeRef]: local.lat < 0 ? "S" : "N", [G.GPSLatitude]: paraGms(local.lat), [G.GPSLongitudeRef]: local.lng < 0 ? "W" : "E", [G.GPSLongitude]: paraGms(local.lng), [G.GPSDateStamp]: data ?? "", [G.GPSTimeStamp]: [[h ?? 0, 1], [m ?? 0, 1], [s ?? 0, 1]] });
  }
  const bin = piexif.dump({ "0th": zero, Exif: exif, GPS: gps, "1st": {}, thumbnail: null } as never);
  const out = piexif.insert(bin, limpo.dataUrl);
  const b64 = out.slice(out.indexOf(",") + 1);
  return new Blob([deBase64(b64).slice().buffer], { type: "image/jpeg" });
}
