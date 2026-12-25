import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getConfig } from '../config';
import { ReownKeyForm } from './ReownKey';

describe('ReownKeyForm', () => {
  const reload = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { origin: 'https://wc-testbed.xch.nyc', reload },
    });
  });

  afterEach(() => {
    cleanup();
    reload.mockReset();
  });

  it('asks for a key, names this origin for the allowlist, and links to Reown', () => {
    render(<ReownKeyForm />);
    expect(screen.getByText(/A Reown key is required/)).toBeTruthy();
    expect(screen.getByText('https://wc-testbed.xch.nyc')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'dashboard.reown.com' }).getAttribute('href')).toBe(
      'https://dashboard.reown.com',
    );
    expect(screen.getByText(/No affiliation/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Use key' })).toHaveProperty('disabled', true);
  });

  it('warns about a malformed key but still lets it be saved', () => {
    render(<ReownKeyForm />);
    fireEvent.change(screen.getByLabelText('Reown key'), { target: { value: 'nope' } });
    expect(screen.getByText(/doesn’t look like a Reown project id/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Use key' }));
    expect(getConfig().projectId).toBe('nope');
  });

  it('saves a key in this browser and reloads', () => {
    render(<ReownKeyForm />);
    const key = '0123456789abcdef0123456789abcdef';
    fireEvent.change(screen.getByLabelText('Reown key'), { target: { value: ` ${key} ` } });
    expect(screen.queryByText(/doesn’t look like/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Use key' }));
    expect(getConfig().projectId).toBe(key);
    expect(reload).toHaveBeenCalledOnce();
  });
});
