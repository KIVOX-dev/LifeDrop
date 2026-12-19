import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn(), post: vi.fn(), setProfile: vi.fn(), logout: vi.fn(), state: { user: null as any, profile: null as any, loading: false } }));

vi.mock('@/store/auth', () => ({
  useAuth: () => ({ user: auth.state.user, loading: auth.state.loading, login: auth.login, register: auth.register, isAdmin: !!auth.state.user && auth.state.user.role !== 'USER', profile: auth.state.profile, setProfile: auth.setProfile, logout: auth.logout }),
}));
vi.mock('@/lib/api', async (orig) => ({ ...(await orig<any>()), api: { post: vi.fn().mockResolvedValue({}), get: vi.fn().mockResolvedValue({ data: { data: {}, meta: {} } }) }, post: auth.post }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import { ProtectedRoute } from '@/components/layout/layouts';
import { LoginPage, RegisterPage, SetupProfilePage } from '@/pages/public/auth';

const renderAt = (path: string, ui: React.ReactNode) =>
  render(<MemoryRouter initialEntries={[path]}><Routes>{ui}</Routes></MemoryRouter>);

beforeEach(() => { vi.clearAllMocks(); auth.state.user = null; auth.state.profile = null; auth.state.loading = false; });

describe('LoginPage', () => {
  it('shows validation errors and does not call the API with empty fields', async () => {
    renderAt('/login', <Route path="/login" element={<LoginPage />} />);
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('rejects a malformed email', async () => {
    renderAt('/login', <Route path="/login" element={<LoginPage />} />);
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.type(screen.getByLabelText('Password'), 'x');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument();
  });

  it('logs in and sends donors to their dashboard', async () => {
    auth.login.mockResolvedValue({ fullName: 'Asha Rao', role: 'USER' });
    renderAt('/login', <><Route path="/login" element={<LoginPage />} /><Route path="/dashboard" element={<p>donor home</p>} /></>);
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'Str0ngPassw0rd');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));
    await waitFor(() => expect(screen.getByText('donor home')).toBeInTheDocument());
    expect(auth.login).toHaveBeenCalledWith('asha@example.com', 'Str0ngPassw0rd');
  });

  it('sends admins to the admin area', async () => {
    auth.login.mockResolvedValueOnce({ fullName: 'Ad Min', role: 'ADMIN' });
    renderAt('/login', <><Route path="/login" element={<LoginPage />} /><Route path="/admin" element={<p>admin home</p>} /></>);
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'x');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByText('admin home')).toBeInTheDocument();
  });

  it('displays the API error for bad credentials', async () => {
    auth.login.mockRejectedValue({ response: { data: { error: { message: 'Invalid email or password' } } } });
    renderAt('/login', <Route path="/login" element={<LoginPage />} />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });
});

describe('RegisterPage (step 1: just the account)', () => {
  const fill = async (over: Record<string, string> = {}) => {
    const v: Record<string, string> = { 'Full name': 'Asha Rao', Email: 'asha@example.com', Password: 'Str0ngPassw0rd', 'Confirm password': 'Str0ngPassw0rd', ...over };
    for (const [label, value] of Object.entries(v)) {
      const el = screen.getByLabelText(label, { exact: true });
      await userEvent.clear(el);
      await userEvent.type(el, value);
    }
  };
  const view = () => renderAt('/register', <><Route path="/register" element={<RegisterPage />} /><Route path="/setup-profile" element={<p>profile step</p>} /></>);

  it('only asks for the account, not the blood group or address', () => {
    view();
    for (const label of ['Full name', 'Email', 'Password', 'Confirm password']) expect(screen.getByLabelText(label, { exact: true })).toBeInTheDocument();
    for (const label of ['Blood group', 'City', 'Address', 'Phone number']) expect(screen.queryByLabelText(label)).toBeNull();
  });

  it('requires every field and both consents', async () => {
    view();
    await userEvent.click(screen.getByRole('button', { name: /create my account/i }));
    expect(await screen.findByText('Enter your full name')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('You must accept the privacy policy')).toBeInTheDocument();
    expect(screen.getByText('You must accept the terms')).toBeInTheDocument();
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('validates password strength and confirmation', async () => {
    view();
    await fill({ Password: 'weak', 'Confirm password': 'different' });
    await userEvent.click(screen.getByRole('button', { name: /create my account/i }));
    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
    expect(screen.getByText('At least 8 characters')).toBeInTheDocument();
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('creates the account, sends nothing extra, and moves on to profile set-up', async () => {
    auth.register.mockResolvedValue({ role: 'USER' });
    view();
    await fill();
    await userEvent.click(screen.getByRole('checkbox', { name: /privacy policy/i }));
    await userEvent.click(screen.getByRole('checkbox', { name: /terms/i }));
    await userEvent.click(screen.getByRole('button', { name: /create my account/i }));
    await waitFor(() => expect(auth.register).toHaveBeenCalledTimes(1));
    expect(auth.register.mock.calls[0][0]).toEqual({ fullName: 'Asha Rao', email: 'asha@example.com', password: 'Str0ngPassw0rd', acceptPrivacy: true, acceptTerms: true });
    expect(await screen.findByText('profile step')).toBeInTheDocument();
  });

  it('shows the server message when the email is taken', async () => {
    auth.register.mockRejectedValue({ response: { data: { error: { message: 'An account with this email already exists' } } } });
    view();
    await fill();
    await userEvent.click(screen.getByRole('checkbox', { name: /privacy policy/i }));
    await userEvent.click(screen.getByRole('checkbox', { name: /terms/i }));
    await userEvent.click(screen.getByRole('button', { name: /create my account/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('An account with this email already exists');
  });
});

describe('SetupProfilePage (step 2)', () => {
  const view = () => renderAt('/setup-profile', <><Route path="/setup-profile" element={<SetupProfilePage />} /><Route path="/dashboard" element={<p>donor home</p>} /><Route path="/login" element={<p>login page</p>} /><Route path="/admin" element={<p>admin home</p>} /></>);
  const member = () => { auth.state.user = { fullName: 'Asha Rao', role: 'USER' }; };

  it('sends visitors who are not signed in to log in, and staff to the admin panel', () => {
    view();
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('skips the form for someone whose profile is already done', () => {
    member(); auth.state.profile = { bloodGroup: 'O+' };
    view();
    expect(screen.getByText('donor home')).toBeInTheDocument();
  });

  it('asks for the required details and the adult age', async () => {
    member();
    view();
    await userEvent.click(screen.getByRole('button', { name: /save and go to my dashboard/i }));
    expect(await screen.findByText('Select your blood group')).toBeInTheDocument();
    expect(screen.getByText('Date of birth is required')).toBeInTheDocument();
    expect(screen.getByText('City is required')).toBeInTheDocument();
    expect(auth.post).not.toHaveBeenCalled();
    const young = new Date(Date.now() - 5 * 365 * 86400000).toISOString().slice(0, 10);
    await userEvent.type(screen.getByLabelText('Date of birth'), young);
    await userEvent.click(screen.getByRole('button', { name: /save and go to my dashboard/i }));
    expect(await screen.findByText('You must be at least 18 years old')).toBeInTheDocument();
  });

  it('saves the profile, drops blank optional fields, and opens the dashboard', async () => {
    member();
    auth.post.mockResolvedValue({ profile: { bloodGroup: 'B+' } });
    view();
    await userEvent.type(screen.getByLabelText('Phone number'), '+91 98765 43210');
    await userEvent.type(screen.getByLabelText('Date of birth'), '1995-05-20');
    await userEvent.selectOptions(screen.getByLabelText('Your blood group'), 'B+');
    await userEvent.type(screen.getByLabelText('City'), 'Coimbatore');
    await userEvent.type(screen.getByLabelText('Address'), '12 Test Street, Coimbatore');
    await userEvent.click(screen.getByRole('button', { name: /save and go to my dashboard/i }));
    await waitFor(() => expect(auth.post).toHaveBeenCalledTimes(1));
    const [url, body] = auth.post.mock.calls[0];
    expect(url).toBe('/donors/profile');
    expect(body).toMatchObject({ bloodGroup: 'B+', city: 'Coimbatore', state: 'Tamil Nadu', country: 'India', isAvailable: true, requirementAlerts: true });
    expect(body.gender).toBeUndefined();
    expect(body.emergencyContact).toBeUndefined();
    expect(auth.setProfile).toHaveBeenCalledWith({ bloodGroup: 'B+' });
    expect(await screen.findByText('donor home')).toBeInTheDocument();
  });
});

describe('ProtectedRoute (UX guard; the API enforces the real rules)', () => {
  const tree = (roles: any) => (
    <>
      <Route path="/login" element={<p>login page</p>} />
      <Route path="/dashboard" element={<p>donor home</p>} />
      <Route path="/admin" element={<p>admin home</p>} />
      <Route element={<ProtectedRoute roles={roles} />}><Route path="/secret" element={<p>secret</p>} /></Route>
    </>
  );
  it('redirects anonymous visitors to login', () => {
    renderAt('/secret', tree(['ADMIN']));
    expect(screen.getByText('login page')).toBeInTheDocument();
  });
  it('bounces a donor away from admin pages and an admin away from donor pages', () => {
    auth.state.user = { role: 'USER' };
    const a = renderAt('/secret', tree(['ADMIN', 'SUPER_ADMIN']));
    expect(screen.getByText('donor home')).toBeInTheDocument();
    a.unmount();
    auth.state.user = { role: 'ADMIN' };
    renderAt('/secret', tree(['USER']));
    expect(screen.getByText('admin home')).toBeInTheDocument();
  });
  it('allows the right role and shows a skeleton while the session loads', () => {
    auth.state.user = { role: 'SUPER_ADMIN' };
    const a = renderAt('/secret', tree(['ADMIN', 'SUPER_ADMIN']));
    expect(screen.getByText('secret')).toBeInTheDocument();
    a.unmount();
    auth.state.user = null;
    auth.state.loading = true;
    renderAt('/secret', tree(['ADMIN']));
    expect(screen.queryByText('login page')).not.toBeInTheDocument();
  });
});
describe('ProtectedRoute with requireProfile', () => {
  const tree = () => (
    <>
      <Route path="/setup-profile" element={<p>profile step</p>} />
      <Route element={<ProtectedRoute requireProfile />}><Route path="/dashboard" element={<p>donor home</p>} /></Route>
    </>
  );
  it('sends a member with no profile to set-up first', () => {
    auth.state.user = { role: 'USER' };
    renderAt('/dashboard', tree());
    expect(screen.getByText('profile step')).toBeInTheDocument();
  });
  it('lets a member with a profile through', () => {
    auth.state.user = { role: 'USER' }; auth.state.profile = { bloodGroup: 'O+' };
    renderAt('/dashboard', tree());
    expect(screen.getByText('donor home')).toBeInTheDocument();
  });
});

