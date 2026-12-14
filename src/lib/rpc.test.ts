import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { isRejection, schemaProblems, toRpcError, unwrap } from './rpc';

describe('rpc', () => {
  it('normalizes errors', () => {
    expect(toRpcError(new Error('boom'))).toEqual({ message: 'boom' });
    expect(toRpcError({ code: 4001, message: 'User rejected' })).toEqual({
      code: 4001,
      message: 'User rejected',
    });
    expect(toRpcError('x')).toEqual({ message: 'x' });
  });

  it('spots user rejections', () => {
    expect(isRejection({ code: 4001, message: 'x' })).toBe(true);
    expect(isRejection({ message: 'User rejected the request' })).toBe(true);
    expect(isRejection({ code: -32602, message: 'Invalid params' })).toBe(false);
  });

  it('unwraps the reference wallet convention', () => {
    expect(unwrap({ data: 5 })).toEqual({ value: 5 });
    expect(unwrap({ error: { message: 'no' } })).toEqual({ error: { message: 'no' } });
    expect('error' in unwrap(5)).toBe(true);
  });

  it('describes schema mismatches by path', () => {
    const s = z.object({ address: z.string() });
    expect(schemaProblems(s, { address: 'x' })).toEqual([]);
    expect(schemaProblems(s, { address: 1 })[0]).toMatch(/^address: /);
    expect(schemaProblems(undefined, 1)).toEqual([]);
  });
});
