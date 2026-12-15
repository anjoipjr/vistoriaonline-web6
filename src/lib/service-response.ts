// Never expose a PHP source file or upstream HTML as a JSON parsing error.
export async function readServiceResponse(response: Response): Promise<unknown> {
  if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    throw new Error('O serviço de acesso não está respondendo corretamente. Verifique se o PHP está ativo no servidor próprio.');
  }
  let result: unknown;
  try { result = await response.json(); }
  catch { throw new Error('O serviço de acesso enviou uma resposta inválida. Tente novamente mais tarde.'); }
  if (!response.ok) {
    // Match known public messages and statuses; never expose arbitrary diagnostics.
    const error = result !== null && typeof result === 'object' && 'error' in result ? result.error : null;
    if (response.status === 401 && error === 'Login inválido.') throw new Error('Login inválido. Verifique e-mail e senha.');
    if (response.status === 409 && error === 'Este é o único documento do carro.') throw new Error('Este é o único documento do carro e não pode ser excluído.');
    if (response.status === 409 && error === 'Este usuário já existe.') throw new Error('Este usuário já existe.');
    if (response.status === 409 && error === 'Finalize o pedido antes de liberar o link.') throw new Error('O servidor ainda exige um pedido finalizado para criar o link. Atualize o PHP com a correção dos links públicos.');
    if (response.status === 401 && (error === 'Faça login.' || error === 'Sessão inválida.')) throw new Error('Sua sessão expirou. Faça login novamente.');
    // Avisos próprios do pedido e do perfil, já escritos para quem usa o site.
    if (response.status === 403 && error === 'Somente administradores criam contas.') throw new Error('O cadastro ainda não está ativo no servidor. Envie a atualização do PHP para liberar.');
    const avisos = ['Seu cadastro aguarda a aprovação do administrador.', 'A senha atual não confere.', 'Informe um e-mail válido.', 'Este e-mail já está cadastrado.', 'Código inválido ou expirado.', 'O envio de e-mail ainda não foi configurado. Contate o administrador.', 'Não foi possível enviar o código. Contate o administrador.', 'A senha deve ter pelo menos 6 caracteres.', 'A nova senha deve ter pelo menos 6 caracteres.', 'A nova senha deve ter pelo menos 8 caracteres.', 'Somente administradores podem alterar.', 'Uma das fotos escolhidas já está em produção.', 'Não há cobrança em aberto.', 'Escolha fotos válidas.', 'Responsável inválido.', 'O pagamento deste pedido já foi informado e está em conferência.', 'Não há pedido em produção.', 'Envie todas as fotos do pedido antes de finalizar.', 'O pedido ainda não foi finalizado.', 'Somente administradores criam contas.', 'Você não pode mudar o tipo da sua própria conta.', 'Conta não encontrada.', 'Usuário deve ter 3 a 50 letras, números, ponto, traço ou sublinhado.', 'A senha deve ter pelo menos 8 caracteres.'];
    if (typeof error === 'string' && avisos.includes(error)) throw new Error(error);
    if (response.status === 401 || response.status === 403) throw new Error('Acesso não autorizado. Verifique seu login e a conexão entre os dois locais.');
    if (response.status === 404 && error === 'Link indisponível.') throw new Error('Este link público não está mais disponível.');
    if (response.status === 503 && error === 'Servidor sem configuração: preencha o conexao.php.') throw new Error('O servidor está sem a senha do banco. Preencha DB_PASS e VISTORIA_API_KEY em vistoriaautos-service/conexao.php no servidor.');
    if (response.status === 429) throw new Error('Muitas tentativas. Aguarde antes de tentar novamente.');
    throw new Error('O serviço não conseguiu concluir a operação.');
  }
  return result;
}