import { setLang, useLang } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** English / Tamil switch. Each button is written in its own language and is never translated. */
export function LangToggle() {
  const lang = useLang();
  return (
    <div data-no-translate role="group" aria-label="Language / மொழி" className="flex shrink-0 rounded-full border bg-white p-0.5">
      {([['en', 'EN', 'English'], ['ta', 'த', 'தமிழ்']] as const).map(([code, short, name]) => (
        <button key={code} type="button" lang={code} aria-label={name} aria-pressed={lang === code} onClick={() => setLang(code)}
          className={cn('grid h-10 min-w-10 place-items-center rounded-full px-2 text-sm font-semibold transition-colors', lang === code ? 'bg-primary text-white' : 'text-ink/70 hover:bg-accent')}>
          {short}
        </button>
      ))}
    </div>
  );
}
