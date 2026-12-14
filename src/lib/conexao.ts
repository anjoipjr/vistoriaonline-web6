// Lê do texto do conexao.php só o endereço e a chave da API; nada de credenciais do banco.
export type Conexao = { url: string; key: string };

function constante(texto: string, nome: string) {
  const achado = new RegExp(`define\\(\\s*['"]${nome}['"]\\s*,\\s*['"]([^'"]*)['"]\\s*\\)`).exec(texto);
  return achado?.[1]?.trim() ?? "";
}

// conexao.php manda; o ambiente só vale quando a constante está vazia ou ausente.
export function lerConexao(texto: string, ambiente: Record<string, string | undefined> = {}): Conexao {
  return {
    url: constante(texto, "VISTORIA_API_URL") || (ambiente["VISTORIA_API_URL"] ?? ""),
    key: constante(texto, "VISTORIA_API_KEY") || (ambiente["VISTORIA_API_KEY"] ?? ""),
  };
}
