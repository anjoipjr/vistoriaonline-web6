import { describe, expect, it } from 'vitest';
import { readServiceResponse } from '@/lib/service-response';

describe('Service responses in both environments', () => {
  it('identifies the old PHP public-link restriction without leaking diagnostics', async () => {
    const response = new Response(JSON.stringify({ error: 'Finalize o pedido antes de liberar o link.' }), { status: 409, headers: { 'Content-Type': 'application/json' } });
    await expect(readServiceResponse(response)).rejects.toThrow('Atualize o PHP com a correção dos links públicos.');
  });
  it('rejects an unexecuted PHP file instead of exposing its contents', async () => {
    const response = new Response('<?php declare(strict_types=1);', { headers: { 'Content-Type': 'application/octet-stream' } });
    await expect(readServiceResponse(response)).rejects.toThrow('Verifique se o PHP está ativo');
  });
  it('rejects malformed JSON without leaking source', async () => {
    const response = new Response('<?php private code', { headers: { 'Content-Type': 'application/json' } });
    await expect(readServiceResponse(response)).rejects.toThrow('resposta inválida');
  });
  it('fails closed when the external service denies access', async () => {
    const response = new Response('{"error":"private diagnostic"}', { status: 403, headers: { 'Content-Type': 'application/json' } });
    await expect(readServiceResponse(response)).rejects.toThrow('Acesso não autorizado');
  });
  it('reads the successful JSON sent by the PHP service', async () => {
    const response = new Response('{"ok":true}', { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    await expect(readServiceResponse(response)).resolves.toEqual({ ok: true });
  });
  it('distinguishes rejected credentials from a rejected service connection', async () => {
    const response = new Response('{"error":"Login inválido."}', { status: 401, headers: { 'Content-Type': 'application/json' } });
    await expect(readServiceResponse(response)).rejects.toThrow('Login inválido. Verifique e-mail e senha.');
  });
  it('reports an existing account instead of a connection failure', async () => {
    const response = new Response('{"error":"Este usuário já existe."}', { status: 409, headers: { 'Content-Type': 'application/json' } });
    await expect(readServiceResponse(response)).rejects.toThrow('Este usuário já existe.');
  });
  it('does not expose unexpected diagnostics even on a registration conflict', async () => {
    const response = new Response('{"error":"SQL password=private diagnostic"}', { status: 409, headers: { 'Content-Type': 'application/json' } });
    await expect(readServiceResponse(response)).rejects.toThrow('O serviço não conseguiu concluir a operação.');
  });
  it('does not trust a login message attached to a service-key rejection', async () => {
    const response = new Response('{"error":"Login inválido."}', { status: 403, headers: { 'Content-Type': 'application/json' } });
    await expect(readServiceResponse(response)).rejects.toThrow('Acesso não autorizado');
  });
  it('asks for a new login when the external session is invalid', async () => {
    const response = new Response('{"error":"Sessão inválida."}', { status: 401, headers: { 'Content-Type': 'application/json' } });
    await expect(readServiceResponse(response)).rejects.toThrow('Sua sessão expirou. Faça login novamente.');
  });
  it('tells a pending sign-up to wait for the administrator', async () => {
    const response = new Response('{"error":"Seu cadastro aguarda a aprovação do administrador."}', { status: 403, headers: { 'Content-Type': 'application/json' } });
    await expect(readServiceResponse(response)).rejects.toThrow('Seu cadastro aguarda a aprovação do administrador.');
  });
});