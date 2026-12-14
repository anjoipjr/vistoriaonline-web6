import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
const item = z.object({ codigo: z.union([z.string(), z.number()]).transform(String), nome: z.string() });
export type FipeItem = z.infer<typeof item>;
export const fipeQuery = (marca = "", modelo = "") => queryOptions({
  queryKey: ["fipe", marca, modelo], staleTime: 86400000,
  queryFn: async (): Promise<FipeItem[]> => {
    const base = "https://parallelum.com.br/fipe/api/v1/carros/marcas";
    const url = modelo ? `${base}/${marca}/modelos/${modelo}/anos` : marca ? `${base}/${marca}/modelos` : base;
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("Catálogo indisponível. Tente novamente.");
    const json: unknown = await response.json();
    return marca && !modelo ? z.object({ modelos: z.array(item) }).parse(json).modelos : z.array(item).parse(json);
  },
});
