import { ArrowRight } from 'lucide-react';
import { HTMLAttributes, ReactNode, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

/** Scroll-driven entrance (IntersectionObserver; no scroll listeners). */
export function Reveal({ children, delay = 0, className, stagger, as = 'div', ...rest }: HTMLAttributes<HTMLElement> & { delay?: number; stagger?: boolean; as?: 'div' | 'ul' | 'ol' | 'dl' }) {
  const Tag = as as 'div';
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (seen || !ref.current) return;
    const io = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } },
      { threshold: 0.1, rootMargin: '0px 0px -5% 0px' },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  return <Tag {...rest} ref={ref} style={{ transitionDelay: seen ? `${delay}ms` : '0ms' }} className={cn(stagger ? 'stagger' : 'reveal', seen && 'in', className)}>{children}</Tag>;
}

const tones = {
  primary: 'bg-primary text-primary-foreground border-primary hover:bg-primary-dark',
  outline: 'border-ink/25 bg-card text-ink hover:border-ink',
  light: 'bg-cream border-cream text-ink hover:bg-accent',
  ghostLight: 'border-cream/40 text-cream hover:border-cream hover:bg-cream hover:text-ink',
} as const;

/** Squared call-to-action link. */
export function ButtonLink({ to, children, tone = 'primary', className }: { to: string; children: ReactNode; tone?: keyof typeof tones; className?: string }) {
  return (
    <Link to={to} className={cn('group inline-flex h-12 items-center justify-center gap-3 rounded-sm border px-6 text-sm font-semibold transition-colors duration-200', tones[tone], className)}>
      {children}
      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

/** Number that counts up the first time it scrolls into view. */
export function CountUp({ value, duration = 1600, className }: { value: number; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(0);
  const [go, setGo] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') { setN(value); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setGo(true); io.disconnect(); } }, { threshold: 0.4 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, [value]);
  useEffect(() => {
    if (!go) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setN(value); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      setN(Math.round(value * (p === 1 ? 1 : 1 - Math.pow(2, -10 * p))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [go, value, duration]);
  return <span ref={ref} className={className}>{n.toLocaleString('en-IN')}</span>;
}
