import { describe, expect, it } from 'vitest';
import { CAMPOS_CRLV, CHAVES_CRLV, extrairCampos } from '@/lib/crlv-campos';
import { crlvDadosSchema } from '@/lib/pdf-crlv';
import { readFileSync } from 'node:fs';
describe('complete CRLV reading', () => {
  it('maps all 41 fields to the same private PHP validator', () => {
    expect(CAMPOS_CRLV).toHaveLength(41);
    expect(new Set(CHAVES_CRLV).size).toBe(41);
    const php = readFileSync('external-php/bootstrap.php', 'utf8');
    const keys = JSON.parse(php.match(/const CRLV_FIELDS = (\[[^;]+\]);/)?.[1] ?? '[]');
    expect(keys).toEqual(CHAVES_CRLV);
  });
  it('preserves literal asterisks and separates adjacent columns', () => {
    const fields = extrairCampos([
      {s:'CÓDIGO DE SEGURANÇA DO CLA',x:31,y:600}, {s:'CAT',x:162,y:600},
      {s:'12345678900',x:31,y:577}, {s:'***',x:162,y:577},
      {s:'CAT. TARIF',x:316,y:531}, {s:'DATA DE QUITAÇÃO',x:389,y:531},
      {s:'*',x:316,y:513}, {s:'*',x:389,y:513},
    ],595);
    expect(fields['codigo_seguranca_cla']).toBe('12345678900');
    expect(fields['cat']).toBe('***');
    expect(fields['dpvat_cat_tarif']).toBe('*');
    expect(fields['dpvat_data_quitacao']).toBe('*');
  });
  it('keeps missing cells empty rather than borrowing a nearby value', () => {
    const fields=extrairCampos([{s:'PLACA',x:31,y:720},{s:'EXERCÍCIO',x:103,y:720},{s:'ABC1D23',x:31,y:707}],595);
    expect(fields['placa']).toBe('ABC1D23'); expect(fields['exercicio']).toBe('');
    expect(Object.keys(crlvDadosSchema.parse(fields))).toHaveLength(41);
  });
  it('keeps multiline observations and excludes the promotional footer', () => {
    const fields=extrairCampos([{s:'OBSERVAÇÕES DO VEÍCULO',x:28,y:410},{s:'RESTRIÇÃO *',x:28,y:392},{s:'SEGUNDA LINHA',x:28,y:380},{s:'MENSAGENS SENATRAN',x:28,y:157},{s:'Texto promocional',x:28,y:120}],595);
    expect(fields['observacoes']).toBe('RESTRIÇÃO *\nSEGUNDA LINHA');
  });
});
