// Somente servidor: o conexao.php da raiz é a fonte única do endereço e da chave da API.
import texto from "../../conexao.php?raw";
import { lerConexao } from "./conexao";

export const conexao = () => lerConexao(texto, process.env);
