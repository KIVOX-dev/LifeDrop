import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, MailCheck, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button, Card, Field, Input, Select, Skeleton, Textarea } from '@/components/ui/primitives';
import { api, errorMessage, post } from '@/lib/api';
import { useSeo } from '@/lib/hooks';
import { isMember } from '@/lib/roles';
import { AccountForm, accountSchema, loginSchema, passwordRule, ProfileSetupForm, profileSetupSchema } from '@/lib/schemas';
import { BLOOD_GROUPS, cn, MAX_UPLOAD_MB, todayISO } from '@/lib/utils';
import { Logo } from '@/components/layout/layouts';
import { useAuth } from '@/store/auth';

function AuthFrame({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center px-4 pb-8 pt-28">
      <div className="w-full max-w-md">
        <div className="mb-4 text-center"><Link to="/" className="inline-block"><Logo variant="stacked" /></Link></div>
        <Card className="enter border-t-4 border-t-primary p-5 sm:p-6">
          <h1 className="font-display text-2xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          <div className="mt-4">{children}</div>
        </Card>
        {footer && <p className="mt-4 text-center text-sm text-muted-foreground">{footer}</p>}
      </div>
    </div>
  );
}

export function LoginPage() {
  useSeo('Log in', 'Log in to your Dhaanam donor or admin account.');
  const { login } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(loginSchema) });
  const [error, setError] = useState('');

  return (
    <AuthFrame title="Welcome back" subtitle="Log in to continue." footer={<>New to Dhaanam? <Link className="font-semibold text-primary" to="/register">Become a donor</Link></>}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit(async (v) => {
          setError('');
          try {
            const user = await login(v.email, v.password);
            toast.success(`Welcome, ${user.fullName.split(' ')[0]}`);
            navigate(loc.state?.from ?? (isMember(user.role) ? '/dashboard' : '/admin'), { replace: true });
          } catch (e) { setError(errorMessage(e, 'Could not log in')); }
        })}
      >
        {error && <p role="alert" className="rounded-lg bg-destructive-soft p-3 text-sm font-medium text-destructive">{error}</p>}
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <Input id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register('password')} />
        </Field>
        <div className="text-right text-sm"><Link className="font-medium text-primary" to="/forgot-password">Forgot password?</Link></div>
        <Button type="submit" className="w-full" loading={isSubmitting}>Log in</Button>
      </form>
    </AuthFrame>
  );
}

/* ----------------------------- sign-up: two short steps ----------------------------- */
const SIGNUP_STEPS = [['Create account', 'Your name, email and a password'], ['Set up profile', 'Blood group and where you live'], ['Start', 'Your dashboard']] as const;

/** Red progress panel + the form beside it. The same frame is used for both steps so it feels like one journey. */
export function SignupShell({ step, title, subtitle, children }: { step: 0 | 1; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="container max-w-5xl pb-10 pt-28">
      <div className="enter overflow-hidden rounded-2xl border shadow-float lg:grid lg:grid-cols-[18rem_1fr]">
        <aside className="on-red p-5 lg:flex lg:flex-col lg:p-7">
          <h1 className="font-display text-2xl leading-tight lg:text-3xl">{title}</h1>
          <p className="mt-2 text-sm text-white/80">{subtitle}</p>
          <ol className="mt-5 grid grid-cols-3 gap-2 lg:mt-8 lg:grid-cols-1 lg:gap-1" aria-label="Sign-up progress">
            {SIGNUP_STEPS.map(([name, hint], i) => (
              <li key={name} aria-current={i === step ? 'step' : undefined} className={cn('flex flex-col items-center gap-2 rounded-lg p-2 text-center lg:flex-row lg:gap-3 lg:text-left', i === step && 'bg-white/10')}>
                <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full border text-sm font-semibold', i <= step ? 'border-white bg-white text-primary' : 'border-white/40 text-white/70')}>{i < step ? <Check className="h-4 w-4" aria-hidden /> : i + 1}</span>
                <span><span className="block text-xs font-semibold lg:text-sm">{name}</span><span className="hidden text-xs text-white/70 lg:block">{hint}</span></span>
              </li>
            ))}
          </ol>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/25" aria-hidden><div className="h-full origin-left bg-white transition-transform duration-500 ease-fluid" style={{ transform: `scaleX(${(step + 1) / SIGNUP_STEPS.length})` }} /></div>
          <p className="mt-auto hidden pt-8 text-xs text-white/70 lg:block">Dhaanam never decides medical eligibility. Qualified medical staff always do.</p>
        </aside>
        <div className="bg-card p-5 sm:p-8">{children}</div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  useSeo('Become a donor', 'Register as a blood donor on Dhaanam and get notified about verified blood requests.');
  const { register: signUp } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors: e, isSubmitting } } = useForm<AccountForm>({ resolver: zodResolver(accountSchema) as any, defaultValues: { acceptPrivacy: false, acceptTerms: false } });

  return (
    <SignupShell step={0} title="Become a Dhaanam donor" subtitle="Create your account first. Next you will set up your profile.">
      <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
        setError('');
        try {
          const { confirmPassword, ...account } = v;
          await signUp(account);
          toast.success('Account created! Check your inbox to verify your email.');
          navigate('/setup-profile', { replace: true });
        } catch (err) { setError(errorMessage(err, 'Registration failed')); }
      })}>
        {error && <p role="alert" className="rounded-lg bg-destructive-soft p-3 text-sm font-medium text-destructive">{error}</p>}
        <Field label="Full name" htmlFor="fullName" error={e.fullName?.message}><Input id="fullName" autoComplete="name" aria-invalid={!!e.fullName} {...register('fullName')} /></Field>
        <Field label="Email" htmlFor="email" error={e.email?.message}><Input id="email" type="email" autoComplete="email" aria-invalid={!!e.email} {...register('email')} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" htmlFor="password" error={e.password?.message} hint="8+ characters with upper, lower case and a number"><Input id="password" type="password" autoComplete="new-password" aria-invalid={!!e.password} {...register('password')} /></Field>
          <Field label="Confirm password" htmlFor="confirmPassword" error={e.confirmPassword?.message}><Input id="confirmPassword" type="password" autoComplete="new-password" aria-invalid={!!e.confirmPassword} {...register('confirmPassword')} /></Field>
        </div>
        <div className="space-y-3 rounded-lg bg-muted/60 p-4 text-sm">
          <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary" {...register('acceptPrivacy')} /><span>I have read and accept the <Link target="_blank" className="font-semibold text-primary underline" to="/privacy">Privacy Policy</Link> and consent to Dhaanam processing my personal and blood group information.</span></label>
          {e.acceptPrivacy && <p role="alert" className="text-xs font-medium text-destructive">{e.acceptPrivacy.message}</p>}
          <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary" {...register('acceptTerms')} /><span>I accept the <Link target="_blank" className="font-semibold text-primary underline" to="/terms">Terms &amp; Conditions</Link> and understand Dhaanam does not provide medical advice or eligibility decisions.</span></label>
          {e.acceptTerms && <p role="alert" className="text-xs font-medium text-destructive">{e.acceptTerms.message}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>Create my account<ArrowRight className="h-4 w-4" aria-hidden /></Button>
        <p className="text-center text-sm text-muted-foreground">Already registered? <Link className="font-semibold text-primary" to="/login">Log in</Link></p>
      </form>
    </SignupShell>
  );
}

/** Shown once, straight after sign-up, and again at login until it is finished. The dashboard stays locked until then. */
export function SetupProfilePage() {
  useSeo('Set up your profile');
  const { user, profile, loading, setProfile, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [picture, setPicture] = useState<File | null>(null);
  const [pictureError, setPictureError] = useState('');
  const { register, handleSubmit, formState: { errors: e, isSubmitting } } = useForm<ProfileSetupForm>({
    resolver: zodResolver(profileSetupSchema) as any,
    defaultValues: { country: 'India', state: 'Tamil Nadu', city: '', gender: '', bloodGroup: '' as any, isAvailable: true, requirementAlerts: true, phone: '', dateOfBirth: '', address: '', emergencyName: '', emergencyPhone: '' },
  });

  if (loading) return <div className="container max-w-3xl pt-32"><Skeleton className="h-96" /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: '/setup-profile' }} />;
  if (!isMember(user.role)) return <Navigate to="/admin" replace />;
  if (profile) return <Navigate to="/dashboard" replace />;

  const onPick = (f?: File) => {
    setPictureError('');
    if (!f) return setPicture(null);
    if (!['image/jpeg', 'image/png'].includes(f.type)) return setPictureError('Use a JPG or PNG image');
    if (f.size > MAX_UPLOAD_MB * 1024 * 1024) return setPictureError(`Max ${MAX_UPLOAD_MB} MB`);
    setPicture(f);
  };

  return (
    <SignupShell step={1} title="Set up your profile" subtitle={`Welcome, ${user.fullName.split(' ')[0]}. One last step before your dashboard.`}>
      <form noValidate className="space-y-6" onSubmit={handleSubmit(async (v) => {
        setError('');
        try {
          const { emergencyName, emergencyPhone, gender, ...rest } = v;
          const out = await post('/donors/profile', {
            ...rest,
            ...(gender ? { gender } : {}),
            ...(emergencyName || emergencyPhone ? { emergencyContact: { name: emergencyName || undefined, phone: emergencyPhone || undefined } } : {}),
          });
          if (picture) {
            const fd = new FormData();
            fd.append('picture', picture);
            await api.post('/donors/profile/picture', fd).catch(() => toast.warning('Profile saved, but the picture could not be uploaded. Add it later in your profile.'));
          }
          setProfile(out.profile);
          toast.success('Profile ready. Welcome to Dhaanam!');
          navigate('/dashboard', { replace: true });
        } catch (err) { setError(errorMessage(err, 'Could not save your profile')); }
      })}>
        {error && <p role="alert" className="rounded-lg bg-destructive-soft p-3 text-sm font-medium text-destructive">{error}</p>}

        <fieldset className="space-y-4">
          <legend className="mb-1 text-sm font-semibold text-primary">About you</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Phone number" htmlFor="phone" error={e.phone?.message}><Input id="phone" type="tel" autoComplete="tel" placeholder="+91 98765 43210" aria-invalid={!!e.phone} {...register('phone')} /></Field>
            <Field label="Date of birth" htmlFor="dob" error={e.dateOfBirth?.message}><Input id="dob" type="date" max={todayISO()} aria-invalid={!!e.dateOfBirth} {...register('dateOfBirth')} /></Field>
            <Field label="Gender (optional)" htmlFor="gender"><Select id="gender" {...register('gender')}><option value="">Prefer not to say</option><option value="FEMALE">Female</option><option value="MALE">Male</option><option value="OTHER">Other</option></Select></Field>
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-1 text-sm font-semibold text-primary">Blood group</legend>
          <Field label="Your blood group" htmlFor="bloodGroup" error={e.bloodGroup?.message} hint="Used only to choose who is alerted. Medical staff decide whether you can donate.">
            <Select id="bloodGroup" aria-invalid={!!e.bloodGroup} {...register('bloodGroup')}><option value="" disabled>Select…</option>{BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}</Select>
          </Field>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-1 text-sm font-semibold text-primary">Where you live</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="City" htmlFor="city" error={e.city?.message}><Input id="city" autoComplete="address-level2" aria-invalid={!!e.city} {...register('city')} /></Field>
            <Field label="State" htmlFor="state" error={e.state?.message}><Input id="state" autoComplete="address-level1" aria-invalid={!!e.state} {...register('state')} /></Field>
            <Field label="Country" htmlFor="country" error={e.country?.message}><Input id="country" autoComplete="country-name" aria-invalid={!!e.country} {...register('country')} /></Field>
          </div>
          <Field label="Address" htmlFor="address" error={e.address?.message}><Textarea id="address" rows={2} autoComplete="street-address" aria-invalid={!!e.address} {...register('address')} /></Field>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-1 text-sm font-semibold text-primary">Emergency contact and photo (optional)</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Contact name" htmlFor="emName"><Input id="emName" {...register('emergencyName')} /></Field>
            <Field label="Contact phone" htmlFor="emPhone" error={e.emergencyPhone?.message}><Input id="emPhone" type="tel" {...register('emergencyPhone')} /></Field>
            <Field label="Profile picture" htmlFor="picture" error={pictureError}><Input id="picture" type="file" accept="image/png,image/jpeg" className="h-auto py-1.5" onChange={(ev) => onPick(ev.target.files?.[0])} /></Field>
          </div>
        </fieldset>

        <fieldset className="space-y-3 rounded-lg bg-muted/60 p-4 text-sm">
          <legend className="sr-only">Alerts</legend>
          <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary" {...register('isAvailable')} /><span><span className="font-semibold">I am available to donate.</span> You can pause this any time from your dashboard.</span></label>
          <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary" {...register('requirementAlerts')} /><span><span className="font-semibold">Email me when a request matches my blood group.</span> Only verified requests, and you can unsubscribe in one tap.</span></label>
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="min-h-11 text-sm font-semibold text-muted-foreground hover:text-foreground" onClick={async () => { await logout(); navigate('/'); }}>Log out</button>
          <Button type="submit" size="lg" loading={isSubmitting}>Save and go to my dashboard<ArrowRight className="h-4 w-4" aria-hidden /></Button>
        </div>
      </form>
    </SignupShell>
  );
}

export function ForgotPasswordPage() {
  useSeo('Forgot password');
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(z.object({ email: z.string().trim().email('Enter a valid email') })) });
  return (
    <AuthFrame title="Forgot your password?" subtitle="We'll email you a reset link." footer={<Link className="font-semibold text-primary" to="/login">Back to log in</Link>}>
      {sent ? (
        <div className="flex flex-col items-center gap-3 py-4 text-center"><MailCheck className="h-10 w-10 text-success" /><p className="text-sm">If an account exists for that email, a reset link is on its way. It expires in 1 hour.</p></div>
      ) : (
        <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => { try { await post('/auth/forgot-password', v); setSent(true); } catch (e) { toast.error(errorMessage(e)); } })}>
          <Field label="Email" htmlFor="fp-email" error={errors.email?.message}><Input id="fp-email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register('email')} /></Field>
          <Button type="submit" className="w-full" loading={isSubmitting}>Send reset link</Button>
        </form>
      )}
    </AuthFrame>
  );
}

export function ResetPasswordPage() {
  useSeo('Reset password');
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const schema = z.object({ password: passwordRule, confirm: z.string() }).refine((d) => d.password === d.confirm, { path: ['confirm'], message: 'Passwords do not match' });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) });
  if (!token) return <AuthFrame title="Invalid link"><p className="text-sm">This reset link is missing its token. <Link className="font-semibold text-primary" to="/forgot-password">Request a new one</Link>.</p></AuthFrame>;
  return (
    <AuthFrame title="Choose a new password">
      <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
        try { await post('/auth/reset-password', { token, password: v.password }); toast.success('Password updated. Please log in.'); navigate('/login'); } catch (e) { toast.error(errorMessage(e)); }
      })}>
        <Field label="New password" htmlFor="np" error={errors.password?.message}><Input id="np" type="password" autoComplete="new-password" {...register('password')} /></Field>
        <Field label="Confirm password" htmlFor="cp" error={errors.confirm?.message}><Input id="cp" type="password" autoComplete="new-password" {...register('confirm')} /></Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>Update password</Button>
      </form>
    </AuthFrame>
  );
}

export function VerifyEmailPage() {
  useSeo('Verify email');
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState<'loading' | 'ok' | 'error'>(token ? 'loading' : 'error');
  const [msg, setMsg] = useState('This verification link is missing its token.');
  const ran = useRef(false);
  const { user, reload } = useAuth();
  useEffect(() => {
    if (!token || ran.current) return;
    ran.current = true; // StrictMode runs effects twice; the token is single-use
    post('/auth/verify-email', { token })
      .then(() => { setState('ok'); if (user) void reload(); })
      .catch((e) => { setState('error'); setMsg(errorMessage(e, 'Verification failed')); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  return (
    <AuthFrame title="Email verification">
      <div className="flex flex-col items-center gap-3 py-4 text-center" aria-live="polite">
        {state === 'loading' && <p className="text-sm text-muted-foreground">Verifying…</p>}
        {state === 'ok' && (<><CheckCircle2 className="h-12 w-12 text-success" /><p className="font-semibold">Your email is verified!</p><Button asChild><Link to="/dashboard">Go to dashboard</Link></Button></>)}
        {state === 'error' && (<><XCircle className="h-12 w-12 text-destructive" /><p className="text-sm">{msg}</p><Button asChild variant="outline"><Link to="/dashboard">Back to dashboard</Link></Button></>)}
      </div>
    </AuthFrame>
  );
}
