import { describe, expect, it } from 'vitest';
import { setLang, startI18n, translate } from '@/lib/i18n';

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('English / Tamil switch', () => {
  it('translates known text and patterns, and leaves unknown text alone', () => {
    expect(translate('Log in', 'ta')).toBe('உள்நுழைக');
    expect(translate(' Step 2 of 3 ', 'ta')).toBe(' படி 2 / 3 ');
    expect(translate('Asha Rao', 'ta')).toBe('Asha Rao');
    expect(translate('constructor', 'ta')).toBe('constructor');
  });

  it('swaps the page both ways, follows new renders and keeps typed input', async () => {
    document.body.innerHTML = '<p>Log in</p><input placeholder="Search hospital or city"><span data-no-translate>Home</span>';
    const input = document.querySelector('input')!;
    input.value = 'Home';
    const stop = startI18n();
    setLang('ta');
    const p = document.querySelector('p')!;
    expect(p.textContent).toBe('உள்நுழைக');
    expect(input.placeholder).not.toBe('Search hospital or city');
    expect(input.value).toBe('Home');
    expect(document.querySelector('span')!.textContent).toBe('Home');
    expect(document.documentElement.lang).toBe('ta');
    p.firstChild!.nodeValue = 'Continue'; // what React does on re-render
    await tick();
    expect(p.textContent).toBe('தொடர்');
    setLang('en');
    expect(p.textContent).toBe('Continue');
    expect(input.placeholder).toBe('Search hospital or city');
    stop();
  });
});
