import { describe, expect, it } from "vitest";
import { lerConexao } from "@/lib/conexao";

const php = `<?php
define('DB_PASS', 'segredo');
if (!defined('VISTORIA_API_KEY')) define('VISTORIA_API_KEY', 'chave-do-arquivo');
if (!defined('VISTORIA_API_URL')) define('VISTORIA_API_URL', 'https://exemplo.com/api/index.php');
`;

describe("lerConexao", () => {
  it("usa o conexao.php mesmo quando o ambiente traz valores provisórios", () => {
    expect(lerConexao(php, { VISTORIA_API_URL: "PLACEHOLDER_x", VISTORIA_API_KEY: "PLACEHOLDER_y" }))
      .toEqual({ url: "https://exemplo.com/api/index.php", key: "chave-do-arquivo" });
  });
  it("cai para o ambiente quando a constante está vazia", () => {
    expect(lerConexao("define('VISTORIA_API_KEY', '');", { VISTORIA_API_URL: "https://a.b/api", VISTORIA_API_KEY: "k" }))
      .toEqual({ url: "https://a.b/api", key: "k" });
  });
});
