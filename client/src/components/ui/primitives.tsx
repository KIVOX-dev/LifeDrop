import { Slot } from '@radix-ui/react-slot';
import * as LabelPrimitive from '@radix-ui/react-label';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cva, type VariantProps } from 'class-variance-authority';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { ButtonHTMLAttributes, forwardRef, useState, HTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn, statusTone } from '@/lib/utils';

/* ---------------------------------- Button ---------------------------------- */
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm text-sm font-semibold transition-colors duration-200 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-dark',
        outline: 'border border-ink/25 bg-card text-foreground hover:border-ink',
        ghost: 'hover:bg-muted text-foreground',
        soft: 'bg-accent text-accent-foreground hover:bg-primary/15',
        destructive: 'bg-destructive text-white hover:bg-red-800',
        success: 'bg-success text-white hover:bg-green-800',
      },
      size: { default: 'h-11 px-4 md:h-10', sm: 'h-11 px-3 text-xs md:h-9', lg: 'h-12 px-6 text-base', icon: 'h-11 w-11 md:h-10 md:w-10' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, loading, children, disabled, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} {...props}>
      {asChild ? children : (<>{loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{children}</>)}
    </Comp>
  );
});
Button.displayName = 'Button';

/* ----------------------------------- Inputs ----------------------------------- */
const field = 'w-full rounded-sm border border-ink/20 bg-card px-3.5 transition-colors focus:border-primary text-sm placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-muted aria-[invalid=true]:border-destructive';
/** Every password field gets a show / hide button, so nobody has to guess what they typed on a phone keyboard. */
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, type, ...p }, ref) => {
  const [show, setShow] = useState(false);
  if (type !== 'password') return <input ref={ref} type={type} className={cn(field, 'h-11 sm:h-10', className)} {...p} />;
  return (
    <div className="relative">
      <input ref={ref} type={show ? 'text' : 'password'} className={cn(field, 'h-11 pr-12 sm:h-10', className)} {...p} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-sm text-muted-foreground transition-colors hover:text-foreground">
        {show ? <EyeOff className="h-[18px] w-[18px]" aria-hidden /> : <Eye className="h-[18px] w-[18px]" aria-hidden />}
      </button>
    </div>
  );
});
Input.displayName = 'Input';
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn(field, 'min-h-[88px] py-2', className)} {...p} />
));
Textarea.displayName = 'Textarea';
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, children, ...p }, ref) => (
  <select ref={ref} className={cn(field, 'h-11 pr-8 sm:h-10', className)} {...p}>{children}</select>
));
Select.displayName = 'Select';

export const Label = forwardRef<HTMLLabelElement, LabelPrimitive.LabelProps>(({ className, ...p }, ref) => (
  <LabelPrimitive.Root ref={ref} className={cn('text-sm font-medium leading-none', className)} {...p} />
));
Label.displayName = 'Label';

/** Label + control + error message wired for accessibility. */
export function Field({ label, error, hint, htmlFor, children, className }: { label: string; error?: string; hint?: string; htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p role="alert" className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}

export const Switch = forwardRef<HTMLButtonElement, SwitchPrimitive.SwitchProps>(({ className, ...p }, ref) => (
  <SwitchPrimitive.Root ref={ref} className={cn('relative h-6 w-11 shrink-0 rounded-full before:absolute before:-inset-x-1 before:-inset-y-2.5 bg-slate-300 transition-colors data-[state=checked]:bg-primary disabled:opacity-50', className)} {...p}>
    <SwitchPrimitive.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[22px]" />
  </SwitchPrimitive.Root>
));
Switch.displayName = 'Switch';

/* ------------------------------------ Card ------------------------------------ */
export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => <div className={cn('card', className)} {...p} />;
export const CardHeader = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => <div className={cn('flex items-center justify-between gap-3 p-4 pb-2 sm:p-5 sm:pb-3 [&>a]:-my-2 [&>button]:-my-2', className)} {...p} />;
export const CardTitle = ({ className, ...p }: HTMLAttributes<HTMLHeadingElement>) => <h3 className={cn('text-base font-semibold', className)} {...p} />;
export const CardContent = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => <div className={cn('p-4 pt-2 sm:p-5 sm:pt-2', className)} {...p} />;

/* ------------------------------------ Badge ------------------------------------ */
const tones = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-destructive-soft text-destructive',
  neutral: 'bg-muted text-muted-foreground',
  info: 'bg-blue-50 text-blue-700',
  brand: 'bg-accent text-accent-foreground',
} as const;
export function Badge({ tone = 'neutral', className, children }: { tone?: keyof typeof tones; className?: string; children: ReactNode }) {
  return <span className={cn('inline-flex items-center whitespace-nowrap rounded-sm px-2 py-0.5 text-xs font-semibold', tones[tone], className)}>{children}</span>;
}
export const StatusBadge = ({ status }: { status: string }) => <Badge tone={statusTone[status] ?? 'neutral'}>{status.replace(/_/g, ' ')}</Badge>;

export const BloodBadge = ({ group }: { group: string }) => (
  <span className="inline-flex h-8 min-w-[2.75rem] items-center justify-center rounded-sm bg-primary px-2 text-sm font-bold text-white">{group === 'ALL' ? 'All' : group}</span>
);

/* ---------------------------------- Skeleton ---------------------------------- */
export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn('animate-pulse rounded-md bg-muted', className)} />;
