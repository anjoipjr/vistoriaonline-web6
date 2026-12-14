import { CAMPOS_CRLV, extrairCampos } from "./crlv-campos";
import { z } from "zod";
export const crlvDadosSchema = z.object(Object.fromEntries(CAMPOS_CRLV.map(c => [c.key, z.string().max(c.longo ? 10000 : 1000)])));
export const crlvImportacaoSchema = z.object({ id: z.string().uuid(), campos: crlvDadosSchema, qr_imagem: z.string().max(2000000), qr_texto: z.string().max(20000), nome_arquivo: z.string(), created_at: z.string() });
export type ImportacaoCrlv = z.infer<typeof crlvImportacaoSchema>;

// Browser only: retain the original QR pixels, never regenerate the official code.
export async function lerPdfCompleto(file: File) {
  if (file.size === 0 || file.size > 10485760 || file.type !== "application/pdf") throw new Error("Envie um CRLV em PDF de até 10 MB.");
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).href;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await task.promise;
    if (doc.numPages > 5) throw new Error("Envie um documento com até 5 páginas.");
    const page = await doc.getPage(1); const content = await page.getTextContent();
    const items = content.items.flatMap(i => "str" in i ? [{ s: i.str, x: i.transform[4] ?? 0, y: i.transform[5] ?? 0, rot: Math.abs(i.transform[1] ?? 0) > 0.1 ? 1 : 0 }] : []);
    const text = items.map(i => i.s).join(" ").toUpperCase();
    if (!text.includes("CERTIFICADO DE REGISTRO") || !text.includes("LICENCIAMENTO")) throw new Error("Selecione um CRLV digital válido.");
    const campos = crlvDadosSchema.parse(extrairCampos(items, page.view[2] ?? 595));
    const viewport = page.getViewport({ scale: 2 }); const canvas = document.createElement("canvas"); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, viewport }).promise;
    const ops = await page.getOperatorList(); let matrix = new DOMMatrix(); const stack: DOMMatrix[] = []; let best: { rect: number[]; area: number } | undefined;
    for (let i = 0; i < ops.fnArray.length; i++) {
      const op = ops.fnArray[i]; const args = ops.argsArray[i];
      if (op === pdfjs.OPS.save) stack.push(matrix);
      else if (op === pdfjs.OPS.restore) matrix = stack.pop() ?? new DOMMatrix();
      else if (op === pdfjs.OPS.transform) matrix = matrix.multiply(new DOMMatrix(args));
      else if (op === pdfjs.OPS.paintImageXObject) {
        const image = page.objs.get(args[0]);
        const w = Number(image.width); const h = Number(image.height);
        if (w > 200 && h > 200 && Math.abs(w / h - 1) < 0.15 && (!best || w * h > best.area)) {
          const a = matrix.transformPoint({ x: 0, y: 0 }); const b = matrix.transformPoint({ x: 1, y: 1 });
          const vm = new DOMMatrix(viewport.transform); const va = vm.transformPoint(a); const vb = vm.transformPoint(b);
          best = { area: w * h, rect: [va.x, va.y, vb.x, vb.y] };
        }
      }
    }
    let qr_imagem = ""; let qr_texto = "";
    if (best) {
      const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = best.rect;
      const qr = document.createElement("canvas"); qr.width = Math.ceil(Math.abs(x2-x1)); qr.height = Math.ceil(Math.abs(y2-y1)); const ctx = qr.getContext("2d");
      if (ctx && qr.width && qr.height) {
        ctx.drawImage(canvas, Math.min(x1,x2), Math.min(y1,y2), qr.width, qr.height, 0, 0, qr.width, qr.height);
        qr_imagem = qr.toDataURL("image/png"); const { default: jsQR } = await import("jsqr"); const pixels = ctx.getImageData(0,0,qr.width,qr.height);
        qr_texto = jsQR(pixels.data, qr.width, qr.height)?.data ?? "";
      }
    }
    return { campos, qr_imagem, qr_texto };
  } finally { await task.destroy(); }
}
