import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Input } from '@/components/ui/primitives';

describe('password field', () => {
  it('hides the text by default and shows or hides it on request, keeping what was typed', async () => {
    render(<><label htmlFor="pw">Password</label><Input id="pw" type="password" /></>);
    const field = screen.getByLabelText('Password') as HTMLInputElement;
    await userEvent.type(field, 'Str0ngPass');
    expect(field.type).toBe('password');

    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(field.type).toBe('text');
    expect(field.value).toBe('Str0ngPass');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(field.type).toBe('password');
  });

  it('adds no button to ordinary fields', () => {
    render(<Input aria-label="Email" type="email" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
