import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../theme/ThemeContext';
import Settings from './Settings';

afterEach(() => vi.useFakeTimers());

it('opens reset safely and restores focus and scrolling when dismissed with Escape', async () => {
  vi.useRealTimers();
  const previousOverflow = document.body.style.overflow;
  render(
    <MemoryRouter initialEntries={['/settings?s=periculos']}>
      <ThemeProvider><Settings /></ThemeProvider>
    </MemoryRouter>,
  );
  const trigger = screen.getByRole('button', { name: 'Resetează tot' });
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = screen.getByRole('alertdialog', { name: 'Resetare totală?' });
  expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
  expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Anulează' }));
  expect(document.body.style.overflow).toBe('hidden');
  fireEvent.keyDown(document, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(document.activeElement).toBe(trigger);
  expect(document.body.style.overflow).toBe(previousOverflow);
});

it('clears localStorage before calling electronAPI.hardReset on confirm', async () => {
  vi.useRealTimers();
  const order: string[] = [];
  localStorage.setItem('studyx-test-key', '1');
  const clearSpy = vi.spyOn(localStorage, 'clear').mockImplementation(() => { order.push('clear'); });
  const prevApi = window.electronAPI;
  window.electronAPI = {
    ...(prevApi ?? {}),
    hardReset: vi.fn(async () => { order.push('hardReset'); }),
  } as typeof window.electronAPI;

  try {
    render(
      <MemoryRouter initialEntries={['/settings?s=periculos']}>
        <ThemeProvider><Settings /></ThemeProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Resetează tot' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Resetare totală?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Resetează' }));
    await waitFor(() => expect(order).toEqual(['clear', 'hardReset']));
  } finally {
    clearSpy.mockRestore();
    window.electronAPI = prevApi;
  }
});
