import { Bell, LogOut, Menu } from 'lucide-react';
import { ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { LangToggle } from '@/components/ui/lang-toggle';
import { Skeleton } from '@/components/ui/primitives';
import { api } from '@/lib/api';
import { isMember, roleLabel } from '@/lib/roles';
import { cn, initials } from '@/lib/utils';
import { Role, useAuth } from '@/store/auth';

/** The Dhaanam logo. `nav` is the mark with the wordmark; `full` adds the tagline; `stacked` is the square lock-up. */
export function Logo({ className, variant = 'nav' }: { className?: string; light?: boolean; variant?: 'nav' | 'full' | 'stacked' }) {
  const src = { nav: '/dhaanam-logo-nav.png', full: '/dhaanam-logo.png', stacked: '/dhaanam-stacked.png' }[variant];
  const size = { nav: 'h-11', full: 'h-16', stacked: 'h-28' }[variant];
  return <img src={src} alt="Dhaanam" className={cn('w-auto select-none', size, className)} draggable={false} />;
}

/* ---------------------------------- guards ---------------------------------- */
export function ProtectedRoute({ roles, requireProfile, children }: { roles?: Role[]; /** Members must finish setting up their profile first. */ requireProfile?: boolean; children?: ReactNode }) {
  const { user, profile, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="grid min-h-screen place-items-center"><Skeleton className="h-10 w-40" /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={isMember(user.role) ? '/dashboard' : '/admin'} replace />;
  if (requireProfile && isMember(user.role) && !profile) return <Navigate to="/setup-profile" replace />;
  return <>{children ?? <Outlet />}</>;
}

/* -------------------------------- public layout -------------------------------- */
const publicLinks = [
  ['/', 'Home'], ['/about', 'About'], ['/how-it-works', 'How it works'], ['/requirements', 'Requirements'], ['/leaderboard', 'Leaderboard'], ['/faq', 'FAQ'], ['/contact', 'Contact'],
] as const;
const desktopLinks = publicLinks.filter(([to]) => ['/about', '/how-it-works', '/requirements', '/leaderboard', '/faq'].includes(to));

/** Hamburger whose bars rotate into a perfect X. */
function Burger({ open }: { open: boolean }) {
  const bar = 'absolute left-0 h-[1.5px] w-full bg-current transition-transform duration-300';
  return (
    <span className="relative block h-3 w-5" aria-hidden>
      <span className={cn(bar, 'top-0', open && 'translate-y-[5.25px] rotate-45')} />
      <span className={cn(bar, 'bottom-0', open && '-translate-y-[5.25px] -rotate-45')} />
    </span>
  );
}

export function PublicLayout() {
  const { user, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [open]);
  const dash = isAdmin ? '/admin' : '/dashboard';
  const link = ({ isActive }: { isActive: boolean }) => cn('flex h-10 items-center rounded-full px-4 text-sm font-medium transition-colors duration-200', isActive ? 'bg-accent text-primary' : 'text-ink/70 hover:bg-accent/60 hover:text-ink');

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-full focus:bg-white focus:px-4 focus:py-2">Skip to content</a>

      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-3">
        <div className="pointer-events-auto mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-4 rounded-full border bg-white/90 pl-3 pr-2 shadow-card sm:pl-6 sm:pr-2.5 backdrop-blur-xl">
          <Link to="/" aria-label="Dhaanam home" className="flex min-h-[2.75rem] items-center"><Logo variant="full" className="h-9 min-[360px]:h-11 sm:h-14" /></Link>
          <nav className="hidden h-full items-center gap-1 lg:flex" aria-label="Main">
            {desktopLinks.map(([to, label]) => <NavLink key={to} to={to} className={link}>{label}</NavLink>)}
          </nav>
          <div className="flex items-center gap-1.5">
            <LangToggle />
            {user ? (
              <Link to={dash} className="hidden h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark sm:inline-flex">Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="hidden h-11 items-center rounded-full px-4 text-sm font-semibold text-ink/80 hover:bg-accent sm:inline-flex">Log in</Link>
                <Link to="/register" className="hidden h-11 items-center rounded-full bg-[linear-gradient(135deg,#A30809,#CF0B0C_55%,#F2611C)] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90 sm:inline-flex">Become a donor</Link>
              </>
            )}
            <button className="grid h-11 w-11 place-items-center rounded-full bg-accent text-primary lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}><Burger open={open} /></button>
          </div>
        </div>
      </header>

      {/* mobile menu */}
      <div className={cn('fixed inset-x-0 bottom-0 top-[5.75rem] z-30 overflow-y-auto bg-background transition-[opacity,visibility] duration-300 lg:hidden', open ? 'visible opacity-100' : 'invisible opacity-0')} aria-hidden={!open}>
        <nav className="container flex flex-col py-4" aria-label="Mobile">
          {publicLinks.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} tabIndex={open ? 0 : -1} className={({ isActive }) => cn('border-b py-4 font-display text-3xl', isActive ? 'text-primary' : 'text-ink')}>
              {label}
            </NavLink>
          ))}
          <div className="mt-8 flex gap-3">
            {user ? <Link tabIndex={open ? 0 : -1} to={dash} className="inline-flex h-12 flex-1 items-center justify-center rounded-sm bg-primary font-semibold text-primary-foreground">Dashboard</Link> : (<>
              <Link tabIndex={open ? 0 : -1} to="/login" className="inline-flex h-12 flex-1 items-center justify-center rounded-sm border border-ink/30 font-semibold">Log in</Link>
              <Link tabIndex={open ? 0 : -1} to="/register" className="inline-flex h-12 flex-1 items-center justify-center rounded-sm bg-primary font-semibold text-primary-foreground">Register</Link>
            </>)}
          </div>
        </nav>
      </div>

      <main id="main" className="flex-1"><Outlet /></main>

      <footer className="border-t bg-white text-ink/70">
        <div className="container grid grid-cols-2 gap-8 py-10 md:grid-cols-5 md:py-14">
          <div className="col-span-2">
            <Logo variant="full" />
            <p className="mt-4 max-w-sm text-sm text-muted-foreground"><span lang="ta">தானம்</span> (Dhaanam) means giving. A non-profit, volunteer initiative, free for donors and hospitals.</p>
            <p className="mt-4 max-w-sm text-sm text-muted-foreground">Dhaanam never decides medical eligibility — qualified medical staff always do.</p>
          </div>
          {([
            ['Platform', [['/requirements', 'Blood requirements'], ['/leaderboard', 'Leaderboard'], ['/how-it-works', 'How it works']]],
            ['Organisation', [['/about', 'About'], ['/faq', 'FAQ'], ['/contact', 'Contact'], ['/privacy', 'Privacy'], ['/terms', 'Terms']]],
            ['Account', [['/login', 'Donor / admin login'], ['/register', 'Create account']]],
          ] as [string, [string, string][]][]).map(([heading, links]) => (
            <div key={heading}>
              <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">{heading}</p>
              <ul className="space-y-2.5 text-sm">{links.map(([to, l]) => <li key={to}><Link className="transition-colors hover:text-primary" to={to}>{l}</Link></li>)}</ul>
            </div>
          ))}
        </div>
        <div className="border-t"><div className="container py-5 text-xs text-muted-foreground">© {new Date().getFullYear()} Dhaanam · Donate blood, save lives.</div></div>
      </footer>
    </div>
  );
}

/* ------------------------------- dashboard shell ------------------------------- */
export interface NavItem { to: string; label: string; /** Short name for the phone tab bar. */ short?: string; icon: ReactNode; end?: boolean }

function NotificationBell({ to }: { to: string }) {
  const [unread, setUnread] = useState(0);
  const loc = useLocation();
  useEffect(() => {
    let alive = true;
    api.get('/notifications', { params: { limit: 1 } }).then((r) => alive && setUnread(r.data.meta?.unread ?? 0)).catch(() => undefined);
    return () => { alive = false; };
  }, [loc.pathname]);
  return (
    <Link to={to} className="relative grid h-11 w-11 place-items-center rounded-full bg-white ring-1 ring-black/[0.06] transition-transform duration-500 ease-fluid hover:scale-105 active:scale-95" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
      <Bell className="h-[18px] w-[18px]" />
      {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white ring-2 ring-background">{unread > 9 ? '9+' : unread}</span>}
    </Link>
  );
}

export function DashboardShell({ nav, title, notificationsPath, tabs = 4 }: { nav: NavItem[]; title: string; notificationsPath?: string; tabs?: number }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); }, [loc.pathname]);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-20 items-center px-6"><Link to="/"><Logo /></Link></div>
      <p className="px-6 pb-2 pt-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">{title}</p>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label={title}>
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}
            className={({ isActive }) => cn('flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium text-ink/65 transition-[background-color,color,transform] duration-500 ease-fluid hover:bg-white hover:text-ink', isActive && 'bg-ink text-white shadow-[0_14px_28px_-14px_rgba(31,15,17,.8)] hover:bg-ink hover:text-white')}>
            <span className="[&>svg]:h-[17px] [&>svg]:w-[17px]">{n.icon}</span>{n.label}
          </NavLink>
        ))}
      </nav>
      <div className="p-3">
        <div className="flex items-center gap-3 rounded-2xl bg-white p-2.5 ring-1 ring-black/[0.05]">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-primary font-display text-sm font-semibold text-white">{initials(user?.fullName)}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user?.fullName}</p><p className="truncate text-[11px] uppercase tracking-wider text-muted-foreground">{roleLabel(user?.role)}</p></div>
          <button aria-label="Log out" className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground transition-colors duration-500 hover:bg-muted" onClick={async () => { await logout(); toast.success('Signed out'); navigate('/'); }}><LogOut className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-72">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 bg-cream/80 lg:block"><div className="h-full border-r border-black/[0.06]">{sidebar}</div></aside>
      <div className={cn('fixed inset-0 z-40 transition-[visibility] duration-700 lg:hidden', open ? 'visible' : 'invisible')}>
        <div className={cn('absolute inset-0 bg-ink/40 transition-opacity duration-700 ease-fluid', open ? 'opacity-100' : 'opacity-0')} onClick={() => setOpen(false)} />
        <aside className={cn('absolute inset-y-0 left-0 w-[86%] max-w-xs bg-cream shadow-2xl transition-transform duration-700 ease-fluid', open ? 'translate-x-0' : '-translate-x-full')}>{sidebar}</aside>
      </div>

      <header className="flex h-16 items-center justify-between px-4 lg:h-20 lg:px-10">
        <Link to="/" className="lg:hidden"><Logo className="text-xl" /></Link>
        <span className="hidden text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-foreground lg:block">{title} · {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        <div className="flex items-center gap-2"><LangToggle />{notificationsPath && <NotificationBell to={notificationsPath} />}</div>
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-32 pt-2 lg:px-10 lg:pb-12"><Outlet /></main>

      {/* floating glass tab bar (mobile) */}
      <nav className="pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 lg:hidden" aria-label={`${title} quick navigation`}>
        <div className="pointer-events-auto mx-auto grid max-w-md rounded-full bg-ink/90 p-1.5 shadow-[0_24px_48px_-16px_rgba(31,15,17,.65)] backdrop-blur-xl" style={{ gridTemplateColumns: `repeat(${tabs + 1}, minmax(0, 1fr))` }}>
          {nav.slice(0, tabs).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn('flex h-12 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium text-white/55 transition-[background-color,color] duration-500 ease-fluid', isActive && 'bg-white text-ink')}>
              <span className="[&>svg]:h-[18px] [&>svg]:w-[18px]">{n.icon}</span>
              <span className="max-w-full truncate px-1">{n.short ?? n.label.split(' ')[0]}</span>
            </NavLink>
          ))}
          <button onClick={() => setOpen(true)} className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium text-white/55" aria-label="More"><Menu className="h-[18px] w-[18px]" />More</button>
        </div>
      </nav>
    </div>
  );
}
