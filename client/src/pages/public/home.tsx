import { ArrowRight, Bell, Check, Coffee, FileCheck2, HeartHandshake, Hospital, Info, Lock, Mail, Moon, Phone, ShieldCheck, Stethoscope, Trophy, Users } from 'lucide-react';
import { ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Requirement } from '@/components/shared/blocks';
import { CountUp, Reveal } from '@/components/ui/fx';
import { get } from '@/lib/api';
import { useFetch, useSeo } from '@/lib/hooks';
import { cn, daysLeft } from '@/lib/utils';
import { useAuth } from '@/store/auth';

const GRADIENT = 'bg-[linear-gradient(135deg,#A30809_0%,#CF0B0C_50%,#F2611C_100%)]';
/** The original crimson-to-orange colours, slowly drifting (see .live-red in index.css). */
const RED_BASE = 'live-red';

const ALERTS: [string, string][] = [['O+ needed · 2 units', 'City hospital, Tamil Nadu'], ['Deadline in 3 days', 'Contact person and phone included'], ['You replied: I can help', 'Hospital staff confirm eligibility']];
const DELIVERY: [string, number, string][] = [['Delivered', 78, 'bg-primary'], ['Sent', 14, 'bg-primary/60'], ['Queued', 8, 'bg-primary/30']];

const DOES_NOT = ['Store, own or supply blood', 'Operate a blood bank or collect blood', 'Guarantee that a donor or a unit of blood will be available', 'Decide whether a donor is medically suitable', 'Charge anyone, or take payment for blood', 'Replace hospitals, blood banks or emergency services'];

const FLOWS: { icon: ReactNode; title: string; steps: [string, string][]; note: string; cta: { to: string; label: string } }[] = [
  {
    icon: <Users />, title: 'I want to donate',
    steps: [['Register', 'Create a free donor account and add your blood group and city.'], ['Get alerted', 'You are told when a verified requirement matches your group.'], ['Donate at the hospital', 'Medical staff check your eligibility and collect the donation.'], ['Upload your certificate', 'A reviewer verifies it and you earn 100 points.']],
    note: 'Registering does not mean you are medically eligible. Staff decide each time.', cta: { to: '/register', label: 'Become a donor' },
  },
  {
    icon: <Phone />, title: 'I need blood',
    steps: [['Contact the hospital', 'The hospital or blood bank is always your first call.'], ['Ask them to publish', 'Hospitals can contact us to publish a verified requirement.'], ['Matching donors are alerted', 'Only opted-in donors with a compatible group are told.'], ['Donors call the hospital', 'Donor and hospital arrange everything directly.']],
    note: 'We connect people. We are not a blood bank and cannot promise a donor will be available.', cta: { to: '/requirements', label: 'See open requirements' },
  },
  {
    icon: <Hospital />, title: 'I am a hospital or blood bank',
    steps: [['Talk to our team', 'Tell us about your hospital or blood bank.'], ['We verify you', 'Requirements are checked before they are published.'], ['Publish a requirement', 'Matching donors are alerted with your address and contact.'], ['Watch delivery', 'See which alerts were delivered, donor by donor.']],
    note: 'Free to use. Dhaanam never charges hospitals or donors.', cta: { to: '/contact', label: 'Talk to our team' },
  },
];

/** Conventional order, universal donor first. */
const GROUPS = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'] as const;
type Group = (typeof GROUPS)[number];
const antigens = (g: Group) => ({ a: g.startsWith('A'), b: g.includes('B'), rh: g.endsWith('+') });
/** Red blood cells: every antigen the donor carries must already be present in the recipient. */
const canDonate = (d: Group, r: Group) => {
  const x = antigens(d), y = antigens(r);
  return (!x.a || y.a) && (!x.b || y.b) && (!x.rh || y.rh);
};

const DAY: { title: string; sub: string; icon: ReactNode; tips: string[] }[] = [
  { title: 'The day before', sub: 'Get ready', icon: <Moon />, tips: ['Sleep well', 'Drink plenty of fluids', 'Eat proper, iron-rich meals', 'Note any medication or recent illness'] },
  { title: 'Donation day', sub: 'At the hospital', icon: <Hospital />, tips: ['Carry a valid photo ID', 'Eat a meal and drink water first', 'A quick health screening comes first', 'Ask for your donation certificate'] },
  { title: 'Afterwards', sub: 'Recover', icon: <Coffee />, tips: ['Rest, have a snack and hydrate', 'Skip heavy exercise for the day', 'Follow the blood bank’s instructions', 'Upload your certificate on Dhaanam'] },
];

/* ------------------------------------------------------------------ pieces */

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="flex items-center justify-center gap-3 text-xs font-semibold uppercase tracking-[0.25em] text-primary/70"><span className="h-px w-8 bg-primary/30" />{children}<span className="h-px w-8 bg-primary/30" /></p>;
}

function Title({ eyebrow, children, sub }: { eyebrow: string; children: ReactNode; sub?: string }) {
  return (
    <Reveal className="mx-auto mb-8 max-w-2xl text-center md:mb-10">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-3 font-head text-3xl uppercase leading-tight tracking-wide md:text-4xl">{children}</h2>
      {sub && <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:text-base">{sub}</p>}
    </Reveal>
  );
}

function Tag({ children, light }: { children: ReactNode; light?: boolean }) {
  return <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em]', light ? 'bg-white/20 text-white' : 'bg-accent text-primary')}>{children}</span>;
}

function Icon({ children, light }: { children: ReactNode; light?: boolean }) {
  return <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-xl [&>svg]:h-5 [&>svg]:w-5', light ? 'bg-white text-primary' : cn(GRADIENT, 'text-white'))} aria-hidden>{children}</span>;
}

const cardBase = 'group relative flex flex-col overflow-hidden rounded-3xl border bg-white p-6 shadow-card transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-float';

function Tiles() {
  return (
    <section className="section">
      <div className="container max-w-6xl">
        <Title eyebrow="Who we are" sub="Most people come to Dhaanam at a stressful moment. This is what it helps with, and just as important, what it does not do.">Why people use Dhaanam</Title>
        <Reveal stagger className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {/* alerts: the big one */}
          <article className={cn('relative flex flex-col justify-between overflow-hidden rounded-3xl p-7 text-white shadow-float md:col-span-2 lg:row-span-2', RED_BASE)}>
              <div className="relative">
              <div className="flex items-center gap-3"><Icon light><Bell /></Icon><Tag light>For donors</Tag></div>
              <h3 className="mt-5 font-head text-3xl uppercase leading-tight tracking-wide">Alerts that reach the right people</h3>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-white/85">When a verified requirement matches your blood group, you get the hospital, address, contact and deadline by email and in-app. Pause or unsubscribe whenever you like.</p>
            </div>
            <ul className="relative mt-7 space-y-2.5" aria-label="Example alerts">
              {ALERTS.map(([t, d], k) => (
                <li key={t} className="alert-in flex items-center gap-3 rounded-2xl bg-white p-3 text-ink shadow-lg" style={{ marginLeft: `${k * 1.25}rem` }}>
                  <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full text-white', GRADIENT)}><Bell className="h-4 w-4" aria-hidden /></span>
                  <span className="min-w-0"><span className="block truncate text-sm font-semibold">{t}</span><span className="block truncate text-xs text-muted-foreground">{d}</span></span>
                </li>
              ))}
              <li className="pt-1 text-xs text-white/70">Examples only, not real requests.</li>
            </ul>
          </article>

          <article className={cardBase}>
            <div className="flex items-center justify-between"><Icon><HeartHandshake /></Icon><Tag>Donors</Tag></div>
            <h3 className="mt-5 text-lg font-semibold">Become a donor</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Register free with your blood group and city. You choose which emails you get.</p>
          </article>

          <article className={cardBase}>
            <div className="flex items-center justify-between"><Icon><FileCheck2 /></Icon><Tag>Donors</Tag></div>
            <h3 className="mt-5 text-lg font-semibold">Keep your certificate</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Upload it after you donate. A reviewer verifies it and tells you either way.</p>
          </article>

          <article className={cardBase}>
            <div className="flex items-center justify-between"><Icon><Trophy /></Icon><Tag>Donors</Tag></div>
            <p className="mt-5 font-head text-5xl text-primary">100</p>
            <h3 className="text-lg font-semibold">Points per verified donation</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Recognition only, with no cash value.</p>
          </article>

          <article className={cardBase}>
            <div className="flex items-center justify-between"><Icon><Hospital /></Icon><Tag>Hospitals</Tag></div>
            <h3 className="mt-5 text-lg font-semibold">Publish a requirement</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Share the group, units, address, deadline and a named contact. We verify it first.</p>
          </article>

          {/* delivery tracking */}
          <article className={cn(cardBase, 'md:col-span-2')}>
            <div className="flex items-center justify-between"><Icon><Mail /></Icon><Tag>Hospitals</Tag></div>
            <h3 className="mt-5 text-lg font-semibold">See every alert, donor by donor</h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">Know which donors were alerted and whether each email was delivered, so your team makes fewer phone calls.</p>
            <div className="mt-5 space-y-2" aria-label="Example delivery status">
              {DELIVERY.map(([l, v, c]) => (
                <div key={l} className="flex items-center gap-3 text-xs">
                  <span className="w-16 font-semibold">{l}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-accent"><span className={cn('bar block h-full origin-left rounded-full', c)} style={{ width: `${v}%` }} /></span>
                  <span className="w-8 text-right text-muted-foreground">{v}%</span>
                </div>
              ))}
              <p className="text-[11px] text-muted-foreground">Example only.</p>
            </div>
          </article>

          <article className={cardBase}>
            <div className="flex items-center justify-between"><Icon><ShieldCheck /></Icon><Tag>Safety</Tag></div>
            <h3 className="mt-5 text-lg font-semibold">Verified requests</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Every requirement names the hospital, address, units and a contact. Nothing is anonymous.</p>
          </article>

          <article className={cardBase}>
            <div className="flex items-center justify-between"><Icon><Stethoscope /></Icon><Tag>Safety</Tag></div>
            <h3 className="mt-5 text-lg font-semibold">Medical staff decide</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Blood group only decides who is notified. Eligibility and compatibility are theirs to judge.</p>
          </article>

          <article className="flex flex-col items-start gap-5 rounded-3xl bg-wine p-7 text-white md:col-span-2 md:flex-row md:items-center lg:col-span-4">
            <Icon light><Lock /></Icon>
            <div className="flex-1">
              <h3 className="font-head text-2xl uppercase tracking-wide">Private by design</h3>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-white/70">Certificates sit in a private vault and open only through short-lived links. You can hide yourself from the leaderboard, export your data or delete your account at any time.</p>
            </div>
            <Link to="/privacy" className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-primary transition-transform hover:-translate-y-0.5">Privacy policy<ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </article>
        </Reveal>
      </div>
    </section>
  );
}

/** Newest open requirements, shown only when there are some. */
function OpenNow() {
  const [rows, setRows] = useState<Requirement[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => get<Requirement[]>('/requirements', { limit: 3 }).then((d) => { if (alive && Array.isArray(d)) setRows(d); }).catch(() => undefined);
    void load();
    const t = setInterval(load, 20_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  if (!rows.length) return null;
  return (
    <section className="pb-10">
      <div className="container max-w-5xl">
        <Title eyebrow="Right now">Needed right now</Title>
        <Reveal as="ul" stagger className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
          {rows.map((r) => (
            <li key={r._id} className="min-w-0">
              <Link to="/requirements" className="card hover-lift flex items-center gap-4 rounded-2xl p-5">
                <span className={cn('grid h-14 w-14 shrink-0 place-items-center rounded-full font-bold text-white', GRADIENT)}>{r.bloodGroup === 'ALL' ? 'All' : r.bloodGroup}</span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{r.hospitalName}</span>
                  <span className="block truncate text-sm text-muted-foreground">{r.city} · {r.unitsRequired} unit{r.unitsRequired > 1 ? 's' : ''} · {Math.max(0, daysLeft(r.lastDateToRespond))}d left</span>
                </span>
              </Link>
            </li>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

function Impact({ donors, donations, points }: { donors?: number; donations?: number; points?: number }) {
  const started = (donors ?? 0) > 0;
  return (
    <section className="pb-14">
      <div className="container max-w-5xl">
        <Title eyebrow="Our impact" sub={started ? 'Real numbers from the platform. They update automatically.' : undefined}>{started ? 'What Dhaanam has done so far' : 'Just getting started'}</Title>
        {started ? (
          <Reveal as="dl" stagger className="grid grid-cols-3 gap-3 md:gap-5">
            {([[donors, 'Donors registered'], [donations, 'Donations verified'], [points, 'Points awarded']] as [number | undefined, string][]).map(([n, l]) => (
              <div key={l} className="card flex flex-col-reverse items-center gap-1 rounded-2xl p-5 text-center">
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground md:text-sm">{l}</dt>
                <dd className="font-head text-4xl text-primary md:text-6xl"><CountUp value={n ?? 0} />+</dd>
              </div>
            ))}
          </Reveal>
        ) : (
          <Reveal className="card mx-auto max-w-2xl rounded-2xl p-6 text-center">
            <p className="text-muted-foreground">Dhaanam is beginning in Tamil Nadu. Early donors help shape how it grows, and the first verified numbers will appear here as people join.</p>
            <Link to="/register" className="mt-2 inline-flex min-h-[2.75rem] items-center gap-2 font-semibold text-primary hover:underline">Be among the first donors <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </Reveal>
        )}
      </div>
    </section>
  );
}

function Promise() {
  return (
    <section className="pb-14">
      <div className="container max-w-5xl">
        <Reveal stagger className="grid gap-4 md:grid-cols-2">
          <div className="card rounded-2xl p-6">
            <h3 className="font-head text-xl uppercase tracking-wide">Dhaanam does not</h3>
            <ul className="mt-4 space-y-3 text-sm">
              {DOES_NOT.map((d) => <li key={d} className="flex gap-3"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-primary/40 text-xs text-primary" aria-hidden>✕</span>{d}</li>)}
            </ul>
          </div>
          <div className="flex flex-col justify-between gap-6 rounded-2xl bg-accent p-6">
            <div>
              <h3 className="flex items-center gap-2 font-head text-xl uppercase tracking-wide text-primary"><Phone className="h-5 w-5" aria-hidden />In an emergency</h3>
              <p className="mt-4 leading-relaxed text-ink/80">In a medical emergency, contact the hospital or emergency services first. Use Dhaanam alongside them, never instead.</p>
            </div>
            <div className="rounded-xl bg-white p-4 text-sm"><p className="font-semibold">A non-profit, volunteer initiative</p><p className="mt-1 text-muted-foreground">Free for donors and hospitals. Blood donation is voluntary and unpaid, so never pay anyone for blood.</p></div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Flows() {
  return (
    <section className="section border-t bg-white">
      <div className="container max-w-6xl">
        <Title eyebrow="How it works" sub="Three things people come here to do. Each one below shows how it works today.">How Dhaanam works</Title>
        <Reveal as="div" stagger tabIndex={0} aria-label="Ways to use Dhaanam" className="rail md:grid md:grid-cols-3 md:gap-5">
          {FLOWS.map((f) => (
            <div key={f.title} className="flex flex-col rounded-2xl border bg-background p-5">
              <span className={cn('mx-auto grid h-12 w-12 place-items-center rounded-xl text-white [&>svg]:h-5 [&>svg]:w-5', GRADIENT)} aria-hidden>{f.icon}</span>
              <h3 className="mt-3 text-center font-head text-xl uppercase tracking-wide">{f.title}</h3>
              <ol className="mt-5 space-y-4">
                {f.steps.map(([t, d], k) => (
                  <li key={t} className="flex gap-3">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-white">{k + 1}</span>
                    <span><span className="block text-sm font-semibold">{t}</span><span className="block text-sm text-muted-foreground">{d}</span></span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 flex gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{f.note}</p>
              <Link to={f.cta.to} className={cn('press mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold text-white', GRADIENT)}>{f.cta.label}<ArrowRight className="h-4 w-4" aria-hidden /></Link>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

function DonationDay() {
  return (
    <section className="section">
      <div className="container max-w-5xl">
        <Title eyebrow="Donation day" sub="General guidance only. Always follow your blood bank or hospital’s instructions.">What to expect</Title>
        <Reveal as="ol" stagger className="relative grid gap-5 md:grid-cols-3">
          <span className="pointer-events-none absolute left-[16.7%] right-[16.7%] top-6 hidden h-1 overflow-hidden rounded-full bg-accent md:block" aria-hidden>
            <span className="line-grow block h-full origin-left rounded-full bg-primary" />
          </span>
          {DAY.map((d, k) => (
            <li key={d.title} className="relative flex flex-col items-center">
              <span className={cn('relative z-10 grid h-12 w-12 place-items-center rounded-full text-white ring-4 ring-[hsl(var(--background))] [&>svg]:h-5 [&>svg]:w-5', GRADIENT)} aria-hidden>{d.icon}</span>
              <div className="card hover-lift -mt-4 w-full flex-1 rounded-3xl p-6 pt-8">
                <p className="text-center text-xs font-bold uppercase tracking-[0.18em] text-primary/70">Step {k + 1} · {d.sub}</p>
                <h3 className="mt-1 text-center font-head text-2xl uppercase tracking-wide">{d.title}</h3>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {d.tips.map((t) => <li key={t} className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />{t}</li>)}
                </ul>
              </div>
            </li>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

function BloodCompatibility() {
  const [sel, setSel] = useState<Group>('O-');
  const gives = GROUPS.filter((g) => canDonate(sel, g));
  const gets = GROUPS.filter((g) => canDonate(g, sel));
  const chips = (list: readonly Group[]) => (
    <ul className="grid grid-cols-4 gap-2">
      {GROUPS.map((g, i) => {
        const on = list.includes(g);
        return (
          <li key={g} style={{ transitionDelay: `${i * 35}ms` }}
            className={cn('grid h-12 place-items-center rounded-xl border font-head text-lg transition-[background-color,color,transform] duration-300', on ? cn(GRADIENT, 'scale-100 border-transparent text-white') : 'scale-95 bg-white text-ink/25')}>
            {g}<span className="sr-only">{on ? ' compatible' : ' not compatible'}</span>
          </li>
        );
      })}
    </ul>
  );
  return (
    <section className="section border-t bg-white">
      <div className="container max-w-5xl">
        <Title eyebrow="Blood groups" sub="Choose a blood group to see who it can donate to, and who it can receive from.">Who can donate to whom</Title>

        <div className="mb-6 flex flex-wrap justify-center gap-2" role="group" aria-label="Choose a blood group">
          {GROUPS.map((g) => (
            <button key={g} aria-pressed={sel === g} onClick={() => setSel(g)}
              className={cn('h-11 min-w-[3.5rem] rounded-full border px-4 font-head text-lg transition-all duration-200', sel === g ? cn(GRADIENT, 'border-transparent text-white shadow-float') : 'bg-white hover:border-primary/40')}>{g}</button>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2" aria-live="polite">
          <div className="rounded-3xl border bg-background p-5">
            <p className="font-head text-xl uppercase tracking-wide"><span className="text-primary">{sel}</span> can donate to <span className="text-muted-foreground">· {gives.length} {gives.length === 1 ? 'group' : 'groups'}</span></p>
            <div className="mt-4">{chips(gives)}</div>
          </div>
          <div className="rounded-3xl border bg-background p-5">
            <p className="font-head text-xl uppercase tracking-wide"><span className="text-primary">{sel}</span> can receive from <span className="text-muted-foreground">· {gets.length} {gets.length === 1 ? 'group' : 'groups'}</span></p>
            <div className="mt-4">{chips(gets)}</div>
          </div>
        </div>
        <p className="mt-4 text-center text-sm text-muted-foreground">{sel === 'O-' ? 'O negative is the universal red cell donor.' : sel === 'AB+' ? 'AB positive is the universal red cell recipient.' : ' '}</p>

        <div className="mt-6 overflow-x-auto rounded-2xl border">
          <table className="w-full min-w-[34rem] border-collapse text-center text-sm">
            <caption className="sr-only">Red blood cell compatibility. Each row is a donor group and each column a recipient group.</caption>
            <thead>
              <tr className="bg-accent">
                <th scope="col" className="p-3 text-left text-xs font-semibold uppercase tracking-wide text-primary">Donor ↓ · Recipient →</th>
                {GROUPS.map((g) => <th key={g} scope="col" className={cn('p-3 font-head text-base', sel === g && 'text-primary underline decoration-2 underline-offset-4')}>{g}</th>)}
              </tr>
            </thead>
            <tbody>
              {GROUPS.map((d) => (
                <tr key={d} className={cn('border-t transition-colors', sel === d && 'bg-accent/60')}>
                  <th scope="row" className="p-3 text-left font-head text-base"><button onClick={() => setSel(d)} className="-my-3 inline-flex min-h-[2.75rem] min-w-[2.75rem] items-center hover:text-primary">{d}</button></th>
                  {GROUPS.map((r) => (
                    <td key={r} className={cn('p-2.5', sel === r && 'bg-accent/40')}>
                      {canDonate(d, r) ? <Check className="mx-auto h-4 w-4 text-primary" aria-label="Compatible" /> : <span className="text-ink/20" aria-label="Not compatible">–</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 flex gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />General guidance for red blood cell donations only. Plasma and platelets follow different rules. Dhaanam does not decide compatibility or eligibility: hospitals cross-match blood, and medical staff always make the final call.</p>
      </div>
    </section>
  );
}

/** Phone-only action bar: appears once the hero has scrolled away and steps aside at the footer. */
function MobileBar({ to, label }: { to: string; label: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const targets = [document.getElementById('hero'), document.querySelector('footer')].filter(Boolean) as Element[];
    const visible = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      setShow(visible.size === 0);
    });
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);
  return (
    <div className={cn('pb-safe fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t bg-white/95 px-4 pt-2 backdrop-blur transition-[transform,visibility] duration-300 md:hidden', show ? 'visible translate-y-0' : 'invisible translate-y-full')}>
      <Link to={to} className={cn('grid h-11 flex-1 place-items-center rounded-full text-sm font-semibold text-white', GRADIENT)}>{label}</Link>
      <Link to="/requirements" className="grid h-11 place-items-center rounded-full border px-4 text-sm font-semibold">Requests</Link>
    </div>
  );
}

export function HomePage() {
  useSeo('Dhaanam – Donate blood, save lives', 'Register as a blood donor, respond to verified blood requirements, upload donation certificates and earn recognition on the Dhaanam leaderboard.');
  const { user } = useAuth();
  const stats = useFetch(() => get('/public/stats'), []);
  const s = stats.data;
  const cta = user ? { to: '/dashboard', label: 'Open dashboard' } : { to: '/register', label: 'Become a donor' };

  return (
    <>
      <MobileBar {...cta} />

      {/* hero */}
      <section id="hero" className="px-3 pb-4 pt-28 sm:px-4">
        <div className={cn('relative mx-auto flex min-h-[26rem] max-w-7xl flex-col items-center justify-center overflow-hidden rounded-[1.75rem] px-5 py-12 text-center text-white shadow-float lg:min-h-[calc(100svh-8.5rem)]', RED_BASE)}>
          <div className="stagger in relative flex flex-col items-center">
            <p className="mb-5 inline-flex flex-wrap items-center justify-center gap-x-2 rounded-full bg-white/15 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] ring-1 ring-white/25 backdrop-blur"><ShieldCheck className="h-3.5 w-3.5" aria-hidden />Volunteer donors · Verified requests · Free for everyone</p>
            <h1 className="max-w-4xl font-head text-4xl uppercase leading-[1.1] tracking-wide sm:text-5xl lg:text-6xl">
              <span className="block">Give blood. Give hope.</span>
              <span className="block text-white/90">Blood donor connections in Tamil Nadu</span>
            </h1>
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base"><span lang="ta" className="font-semibold text-white">தானம்</span> (Dhaanam) is a non-profit initiative that connects volunteer blood donors with verified requirements from hospitals and blood banks. We are not a blood bank, we never charge anyone, and medical staff always decide who can donate.</p>
            <div className="mt-7 flex w-full max-w-md flex-col gap-3 sm:flex-row sm:justify-center">
              <Link to={cta.to} className="press inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white/15 px-7 text-sm font-semibold ring-1 ring-white/40 backdrop-blur hover:bg-white/25">{cta.label}</Link>
              <Link to="/requirements" className="press inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-primary shadow-lg">See who needs blood<ArrowRight className="h-4 w-4" aria-hidden /></Link>
            </div>
            <ul className="mt-6 flex flex-wrap justify-center gap-2 text-xs font-semibold">
              {['Donor community', 'Verified hospitals', 'Recognition'].map((t) => <li key={t} className="rounded-full bg-white/10 px-4 py-1.5 ring-1 ring-white/20">{t}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <OpenNow />
      <Tiles />
      <Impact donors={s?.donors} donations={s?.donations} points={s?.points} />
      <Promise />
      <Flows />
      <DonationDay />
      <BloodCompatibility />

      {/* closing */}
      <section className="px-3 pb-10 sm:px-4">
        <Reveal className={cn('relative mx-auto max-w-5xl overflow-hidden rounded-[1.75rem] px-6 py-12 text-center text-white', RED_BASE)}>
          <div className="relative">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/75">Be the reason someone lives.</p>
            <h2 className="mx-auto mt-3 max-w-2xl font-head text-3xl uppercase leading-tight tracking-wide md:text-5xl">Be someone’s second chance</h2>
            <p className="mx-auto mt-3 max-w-md text-sm text-white/85">It takes about two minutes to join, and it is always free.</p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to={cta.to} className="press inline-flex h-12 items-center justify-center rounded-full bg-white px-7 text-sm font-semibold text-primary">{cta.label}</Link>
              <Link to="/contact" className="press inline-flex h-12 items-center justify-center rounded-full px-7 text-sm font-semibold ring-1 ring-white/50 hover:bg-white/10">Partner as a hospital</Link>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
