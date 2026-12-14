import { describe, expect, it } from 'vitest';
import { placeholders, renderParams, unresolved } from './template';

describe('template', () => {
  it('lists placeholders once, in order', () => {
    expect(placeholders('{"a":"{{x}}","b":"{{ y }}","c":"{{x}}"}')).toEqual(['x', 'y']);
  });

  it('reports unfilled placeholders, treating empty as unfilled', () => {
    expect(unresolved('{"a":"{{x}}","b":"{{y}}"}', { x: '1', y: '' })).toEqual(['y']);
  });

  it('fills strings and turns whole-integer placeholders into numbers', () => {
    const out = renderParams(
      '{"address":"{{address}}","walletId":"{{w}}","msg":"hi {{w}}","list":["{{w}}"]}',
      {
        address: 'xch1abc',
        w: '2',
      },
    );
    expect(out).toEqual({ address: 'xch1abc', walletId: 2, msg: 'hi 2', list: [2] });
  });

  it('fills placeholders in object keys', () => {
    expect(renderParams('{"offer":{"1":-1,"{{cat}}":5}}', { cat: '3' })).toEqual({
      offer: { '1': -1, '3': 5 },
    });
  });

  it('leaves unknown placeholders as written', () => {
    expect(renderParams('{"a":"{{missing}}"}', {})).toEqual({ a: '{{missing}}' });
  });

  it('keeps hex strings as strings', () => {
    expect(renderParams('{"id":"{{id}}"}', { id: 'ab12' })).toEqual({ id: 'ab12' });
  });

  it('treats empty text as no params and throws on bad JSON', () => {
    expect(renderParams('  ', {})).toBeUndefined();
    expect(() => renderParams('{', {})).toThrow(SyntaxError);
  });
});
