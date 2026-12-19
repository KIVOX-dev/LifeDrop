import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ getPaged: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api', async (orig) => ({ ...(await orig<any>()), api: { get: vi.fn(), post: vi.fn() }, getPaged: h.getPaged, get: vi.fn(), post: h.post }));
vi.mock('@/store/auth', () => ({
  useAuth: () => ({
    user: { fullName: 'Asha Rao', role: 'USER', emailVerified: true },
    profile: { bloodGroup: 'O+', city: 'Coimbatore', state: 'Tamil Nadu', country: 'India', phone: '+919876543210' },
    isAdmin: false,
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import { RequestBlood } from '@/pages/donor/pages';

const empty = { items: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } };
beforeEach(() => { vi.clearAllMocks(); h.getPaged.mockResolvedValue(empty); h.post.mockResolvedValue({ status: 'PENDING_REVIEW' }); });

const open = async () => {
  render(<MemoryRouter><RequestBlood /></MemoryRouter>);
  await userEvent.click(await screen.findByRole('button', { name: /new request/i }));
};

describe('request blood (member)', () => {
  it('shows an empty state with a way in when there are no requests', async () => {
    render(<MemoryRouter><RequestBlood /></MemoryRouter>);
    expect(await screen.findByText('You have not requested blood yet')).toBeInTheDocument();
  });

  it('prefills what we already know and checks the required fields', async () => {
    await open();
    expect(screen.getByLabelText('Contact person')).toHaveValue('Asha Rao');
    expect(screen.getByLabelText('Contact phone')).toHaveValue('+919876543210');
    expect(screen.getByLabelText('City')).toHaveValue('Coimbatore');
    await userEvent.click(screen.getByRole('button', { name: /submit for review/i }));
    expect(await screen.findByText('Select the blood group needed')).toBeInTheDocument();
    expect(screen.getByText('Choose the date it is needed by')).toBeInTheDocument();
    expect(h.post).not.toHaveBeenCalled();
  });

  it('sends a clean request: a title made for the donors, no patient name in it, blanks left out', async () => {
    await open();
    await userEvent.selectOptions(screen.getByLabelText('Blood group'), 'A-');
    await userEvent.clear(screen.getByLabelText('Units needed'));
    await userEvent.type(screen.getByLabelText('Units needed'), '2');
    await userEvent.type(screen.getByLabelText('Needed by'), '2099-01-10');
    await userEvent.type(screen.getByLabelText('Hospital / blood bank'), 'City General');
    await userEvent.type(screen.getByLabelText('Full address'), '12 Hospital Road');
    await userEvent.type(screen.getByLabelText('What should donors know?'), 'Scheduled surgery on Friday.');
    await userEvent.click(screen.getByRole('button', { name: /submit for review/i }));

    await waitFor(() => expect(h.post).toHaveBeenCalledTimes(1));
    const [url, body] = h.post.mock.calls[0];
    expect(url).toBe('/requirements/request');
    expect(body).toMatchObject({ bloodGroup: 'A-', unitsRequired: 2, requirementType: 'RED_CELLS', hospitalName: 'City General', city: 'Coimbatore', title: 'A- red blood cells needed at City General' });
    expect(body.patientName).toBeUndefined();
    expect(body.patientAge).toBeUndefined();
    expect(body.doctorRecommendation).toBeUndefined();
    expect(new Date(body.lastDateToRespond).getFullYear()).toBe(2099);
    // back on the list afterwards
    expect(await screen.findByText('You have not requested blood yet')).toBeInTheDocument();
  });

  it('lists a request with its status and a plain explanation, and lets a waiting one be cancelled', async () => {
    h.getPaged.mockResolvedValue({ items: [
      { _id: 'a', bloodGroup: 'O+', requirementType: 'RED_CELLS', unitsRequired: 2, hospitalName: 'City General', city: 'Pune', status: 'PENDING_REVIEW', lastDateToRespond: '2099-01-10T00:00:00Z', createdAt: new Date().toISOString() },
      { _id: 'b', bloodGroup: 'B+', requirementType: 'PLASMA', unitsRequired: 1, hospitalName: 'Metro Hospital', city: 'Pune', status: 'REJECTED', rejectionReason: 'Could not verify the hospital', lastDateToRespond: '2099-01-10T00:00:00Z', createdAt: new Date().toISOString() },
    ], meta: { page: 1, limit: 10, total: 2, totalPages: 1 } });
    render(<MemoryRouter><RequestBlood /></MemoryRouter>);
    expect(await screen.findByText(/Waiting for an administrator/)).toBeInTheDocument();
    expect(screen.getByText('Not approved: Could not verify the hospital')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Cancel request' })).toHaveLength(1); // only the waiting one
  });
});
