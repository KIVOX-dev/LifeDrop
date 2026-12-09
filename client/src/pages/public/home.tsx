import { ArrowRight, Bell, Check, ChevronDown, FileCheck2, HeartHandshake, Hospital, Info, Lock, Mail, Phone, ShieldCheck, Stethoscope, Trophy, Users } from 'lucide-react';
import { ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Requirement } from '@/components/shared/blocks';
import { CountUp, Reveal } from '@/components/ui/fx';
import { get } from '@/lib/api';
import { useFetch, useSeo } from '@/lib/hooks';
import { cn, daysLeft } from '@/lib/utils';
import { useAuth } from '@/store/auth';

const GRADIENT = 'bg-[linear-gradient(135deg,#A3132B_0%,#DB2F25_55%,#F2711C_100%)]';

type Tab = 'all' | 'donors' | 'hospitals' | 'safety';
const TABS: [Tab, string][] = [['all', 'All'], ['donors', 'For donors'], ['hospitals', 'For hospitals'], ['safety', 'Safety']];

const TILES: { tab: Exclude<Tab, 'all'>; icon: ReactNode; title: string; text: string }[] = [
  { tab: 'donors', icon: <HeartHandshake />, title: 'Become a donor', text: 'Register free with your blood group and city. You choose which emails you want and can pause them at any time.' },
  { tab: 'donors', icon: <Bell />, title: 'Get matched alerts', text: 'When a verified requirement matches your blood group, you get the hospital, address, contact and deadline by email and in-app.' },
  { tab: 'donors', icon: <FileCheck2 />, title: 'Upload your certificate', text: 'After you donate, upload the certificate you were given. A reviewer verifies it and tells you either way.' },
  { tab: 'donors', icon: <Trophy />, title: 'Earn recognition', text: 'Each verified donation earns exactly 100 points and a place on the leaderboard. Points are recognition only, with no cash value.' },
  { tab: 'hospitals', icon: <Hospital />, title: 'Publish a requirement', text: 'Share the blood group, units, address, deadline and a named contact. We verify it before it goes live.' },
  { tab: 'hospitals', icon: <Mail />, title: 'Track every alert', text: 'See which donors were alerted and whether each email was delivered, so your team makes fewer phone calls.' },
  { tab: 'safety', icon: <ShieldCheck />, title: 'Verified requests', text: 'Every requirement carries a hospital, full address, units needed and a named contact. Nothing is anonymous.' },
  { tab: 'safety', icon: <Stethoscope />, title: 'Medical staff decide', text: 'Blood group only decides who is notified. Eligibility and compatibility are always decided by medical staff.' },
  { tab: 'safety', icon: <Lock />, title: 'Private by design', text: 'Certificates sit in a private vault and open only through short-lived links. Hide yourself from the leaderboard whenever you like.' },
];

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
    note: 'Free to use. LifeDrop never charges hospitals or donors.', cta: { to: '/contact', label: 'Talk to our team' },
  },
];

const DAY = [
  { title: 'The day before', tips: ['Sleep well', 'Drink plenty of fluids', 'Eat proper, iron-rich meals', 'Note any medication or recent illness'] },
  { title: 'Donation day', tips: ['Carry a valid photo ID', 'Eat a meal and drink water first', 'A quick health screening comes first', 'Ask for your donation certificate'] },
  { title: 'Afterwards', tips: ['Rest, have a snack and hydrate', 'Skip heavy exercise for the day', 'Follow the blood bank’s instructions', 'Upload your certificate on LifeDrop'] },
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

/** Soft network of connected points behind the hero. */
function Network() {
  const pts: [number, number][] = [[8, 30], [20, 70], [32, 20], [44, 82], [58, 14], [70, 66], [82, 28], [92, 76], [15, 48], [50, 50], [76, 48]];
  const links = [[0, 8], [8, 1], [0, 2], [2, 9], [9, 3], [2, 4], [4, 6], [9, 5], [5, 10], [10, 6], [6, 7], [5, 7], [1, 3], [8, 9], [9, 10]];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full text-white/70" aria-hidden>
      {links.map(([a, b]) => <line key={`${a}-${b}`} x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} stroke="currentColor" strokeOpacity=".22" strokeWidth=".25" vectorEffect="non-scaling-stroke" />)}
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".55" fill="currentColor" className="node" style={{ animationDelay: `${i * 0.35}s` }} />)}
    </svg>
  );
}

function Tiles() {
  const [tab, setTab] = useState<Tab>('all');
  const [open, setOpen] = useState<string | null>(null);
  const shown = TILES.filter((t) => tab === 'all' || t.tab === tab);
  return (
    <section className="section">
      <div className="container max-w-5xl">
        <Title eyebrow="Who we are" sub="Most people come to LifeDrop at a stressful moment. These are the concrete things it helps with, and, just as important, what it does not do.">Why people use LifeDrop</Title>
        <div className="mb-6 flex flex-wrap justify-center gap-2" role="tablist" aria-label="Filter">
          {TABS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setOpen(null); }}
              className={cn('rounded-full border px-5 py-1.5 text-sm font-semibold transition-colors duration-200', tab === id ? 'border-primary bg-primary text-white' : 'bg-white hover:border-primary/40')}>{label}</button>
          ))}
        </div>
        <ul key={tab} className="stagger in grid grid-cols-2 items-start gap-3 md:grid-cols-3 md:gap-4">
          {shown.map((t) => {
            const isOpen = open === t.title;
            return (
              <li key={t.title} className={cn('card overflow-hidden rounded-2xl transition-shadow duration-300', isOpen && 'shadow-float')}>
                <button className="flex w-full flex-col items-center gap-3 p-4 text-center md:p-5" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : t.title)}>
                  <span className={cn('grid h-12 w-12 place-items-center rounded-xl text-white transition-transform duration-300 [&>svg]:h-5 [&>svg]:w-5', GRADIENT, isOpen && 'scale-110')} aria-hidden>{t.icon}</span>
                  <span className="flex items-center gap-1 text-sm font-semibold md:text-base">{t.title}<ChevronDown className={cn('h-4 w-4 transition-transform duration-300', isOpen && 'rotate-180')} aria-hidden /></span>
                </button>
                <div className={cn('grid transition-[grid-template-rows] duration-300', isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                  <p className="overflow-hidden px-4 text-sm leading-relaxed text-muted-foreground md:px-5"><span className="block pb-4">{t.text}</span></p>
                </div>
              </li>
            );
          })}
        </ul>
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
        <Reveal as="ul" stagger className="grid gap-4 md:grid-cols-3">
          {rows.map((r) => (
            <li key={r._id}>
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
        <Title eyebrow="Our impact" sub={started ? 'Real numbers from the platform. They update automatically.' : undefined}>{started ? 'What LifeDrop has done so far' : 'Just getting started'}</Title>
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
            <p className="text-muted-foreground">LifeDrop is beginning in Coimbatore. Early donors help shape how it grows, and the first verified numbers will appear here as people join.</p>
            <Link to="/register" className="mt-4 inline-flex items-center gap-2 font-semibold text-primary hover:underline">Be among the first donors <ArrowRight className="h-4 w-4" aria-hidden /></Link>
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
            <h3 className="font-head text-xl uppercase tracking-wide">LifeDrop does not</h3>
            <ul className="mt-4 space-y-3 text-sm">
              {DOES_NOT.map((d) => <li key={d} className="flex gap-3"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-primary/40 text-xs text-primary" aria-hidden>✕</span>{d}</li>)}
            </ul>
          </div>
          <div className="flex flex-col justify-between gap-6 rounded-2xl bg-accent p-6">
            <div>
              <h3 className="flex items-center gap-2 font-head text-xl uppercase tracking-wide text-primary"><Phone className="h-5 w-5" aria-hidden />In an emergency</h3>
              <p className="mt-4 leading-relaxed text-ink/80">In a medical emergency, contact the hospital or emergency services first. Use LifeDrop alongside them, never instead.</p>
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
        <Title eyebrow="How it works" sub="Three things people come here to do. Each one below shows how it works today.">How LifeDrop works</Title>
        <Reveal as="div" stagger tabIndex={0} aria-label="Ways to use LifeDrop" className="rail md:grid md:grid-cols-3 md:gap-5">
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
  const [open, setOpen] = useState(0);
  return (
    <section className="section">
      <div className="container max-w-3xl">
        <Title eyebrow="Donation day" sub="General guidance only. Always follow your blood bank or hospital’s instructions.">What to expect</Title>
        <Reveal stagger className="space-y-3">
          {DAY.map((d, k) => (
            <div key={d.title} className="card overflow-hidden rounded-2xl">
              <button className="flex w-full items-center gap-4 p-4 text-left" aria-expanded={open === k} onClick={() => setOpen(open === k ? -1 : k)}>
                <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold text-white', GRADIENT)}>{k + 1}</span>
                <span className="flex-1 font-semibold">{d.title}</span>
                <ChevronDown className={cn('h-5 w-5 text-primary transition-transform duration-300', open === k && 'rotate-180')} aria-hidden />
              </button>
              <div className={cn('grid transition-[grid-template-rows] duration-300', open === k ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                <ul className="overflow-hidden">
                  {d.tips.map((t) => <li key={t} className="flex gap-3 border-t px-4 py-2.5 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />{t}</li>)}
                </ul>
              </div>
            </div>
          ))}
        </Reveal>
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
  useSeo('LifeDrop – Donate blood, save lives', 'Register as a blood donor, respond to verified blood requirements, upload donation certificates and earn recognition on the LifeDrop leaderboard.');
  const { user } = useAuth();
  const stats = useFetch(() => get('/public/stats'), []);
  const s = stats.data;
  const cta = user ? { to: '/dashboard', label: 'Open dashboard' } : { to: '/register', label: 'Become a donor' };

  return (
    <>
      <MobileBar {...cta} />

      {/* hero */}
      <section id="hero" className="px-3 pb-4 pt-20 sm:px-4 lg:pt-[4.5rem]">
        <div className={cn('relative mx-auto flex min-h-[26rem] max-w-7xl flex-col items-center justify-center overflow-hidden rounded-[1.75rem] px-5 py-12 text-center text-white shadow-float lg:min-h-[calc(100svh-6.5rem)]', GRADIENT)}>
          <Network />
          <div className="stagger in relative flex flex-col items-center">
            <p className="mb-5 inline-flex flex-wrap items-center justify-center gap-x-2 rounded-full bg-white/15 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] ring-1 ring-white/25 backdrop-blur"><ShieldCheck className="h-3.5 w-3.5" aria-hidden />Volunteer donors · Verified requests · Free for everyone</p>
            <h1 className="max-w-4xl font-head text-4xl uppercase leading-[1.1] tracking-wide sm:text-5xl lg:text-6xl">
              <span className="block">Give blood. Give hope.</span>
              <span className="block text-white/90">Blood donor connections in Coimbatore</span>
            </h1>
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">LifeDrop is a non-profit initiative that connects volunteer blood donors with verified requirements from hospitals and blood banks. We are not a blood bank, we never charge anyone, and medical staff always decide who can donate.</p>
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

      {/* closing */}
      <section className="px-3 pb-10 sm:px-4">
        <Reveal className={cn('relative mx-auto max-w-5xl overflow-hidden rounded-[1.75rem] px-6 py-12 text-center text-white', GRADIENT)}>
          <Network />
          <div className="relative">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/75">One platform. Many moments of care.</p>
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
