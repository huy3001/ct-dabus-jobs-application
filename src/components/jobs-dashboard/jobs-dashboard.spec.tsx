import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useApplicationContext } from '@commercetools-frontend/application-shell-connectors';
import { actions, useAsyncDispatch } from '@commercetools-frontend/sdk';
import type { DabusJobsResponse } from '../../types/dabusJobs';
import JobsDashboard from './jobs-dashboard';

jest.mock('@commercetools-frontend/application-shell-connectors', () => {
  const actual: typeof import('@commercetools-frontend/application-shell-connectors') =
    jest.requireActual('@commercetools-frontend/application-shell-connectors');

  return {
    ...actual,
    useApplicationContext: jest.fn(),
  };
});

jest.mock('@commercetools-frontend/sdk', () => {
  const actual: typeof import('@commercetools-frontend/sdk') =
    jest.requireActual('@commercetools-frontend/sdk');

  return {
    ...actual,
    useAsyncDispatch: jest.fn(),
  };
});

const mockedUseApplicationContext = jest.mocked(useApplicationContext);
const mockedUseAsyncDispatch = jest.mocked(useAsyncDispatch);
const getForwardToAction = jest.spyOn(actions.forwardTo, 'get');
const serviceUrl = 'https://service.example.com';

const response: DabusJobsResponse = {
  fetchedAt: '2026-11-27T02:00:00.000Z',
  pastJobs: [
    {
      id: 'past-success',
      jobName: 'Sync products',
      entityType: 'product',
      lastRunAt: '2026-11-27T01:30:00.000Z',
      recordsObserved: 120,
      status: 'SUCCESS',
    },
    {
      id: 'past-failed',
      jobName: 'Sync orders',
      entityType: 'order',
      lastRunAt: null,
      recordsObserved: 0,
      status: 'FAILED',
      errorMessage: 'Dabus rejected the request',
    },
  ],
  upcomingJobs: [
    {
      id: 'upcoming-enabled',
      jobName: 'Nightly product sync',
      cronExpression: '0 0 * * *',
      scheduleLabel: 'Every day at midnight',
      nextRunAt: '2026-11-28T00:00:00.000Z',
      enabled: true,
    },
    {
      id: 'upcoming-disabled',
      jobName: 'Hourly inventory sync',
      cronExpression: '0 * * * *',
      scheduleLabel: 'Every hour',
      nextRunAt: '2026-11-28T01:00:00.000Z',
      enabled: false,
    },
  ],
};

beforeEach(() => {
  mockedUseApplicationContext.mockReturnValue(serviceUrl);
  getForwardToAction.mockClear();
});

it('renders a loading spinner while fetching', () => {
  const dispatch = jest.fn(() => new Promise<DabusJobsResponse>(() => {}));
  mockedUseAsyncDispatch.mockReturnValue(dispatch);

  render(<JobsDashboard />);

  expect(screen.getByRole('status', { name: 'Loading jobs' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled();
});

it('renders past and upcoming jobs from the proxy response', async () => {
  const dispatch = jest.fn().mockResolvedValue(response);
  mockedUseAsyncDispatch.mockReturnValue(dispatch);

  render(<JobsDashboard />);

  expect(
    await screen.findByText('Past Jobs (Recent Sync Activity)')
  ).toBeVisible();
  expect(screen.getByText('Sync products')).toBeVisible();
  expect(screen.getByText('product')).toBeVisible();
  expect(screen.getByText('120')).toBeVisible();
  expect(screen.getByText('SUCCESS')).toBeVisible();
  expect(screen.getByText('Sync orders')).toBeVisible();
  expect(screen.getByText('Dabus rejected the request')).toBeVisible();
  expect(screen.getAllByText('—')).toHaveLength(1);

  expect(screen.getByText('Upcoming Jobs (Schedule)')).toBeVisible();
  expect(screen.getByText('Nightly product sync')).toBeVisible();
  expect(screen.getByText('Every day at midnight')).toBeVisible();
  expect(screen.getByText('0 0 * * *')).toBeVisible();
  expect(screen.getByText('Enabled')).toBeVisible();
  expect(screen.getByText('Disabled')).toBeVisible();

  expect(getForwardToAction).toHaveBeenCalledWith({
    uri: `${serviceUrl}/api/dabus/jobs`,
    includeUserPermissions: true,
  });
  expect(dispatch).toHaveBeenCalledTimes(1);
});

it('shows the proxy error and retries the request', async () => {
  const dispatch = jest
    .fn()
    .mockRejectedValueOnce(new Error('The Dabus service is unavailable'))
    .mockResolvedValueOnce(response);
  mockedUseAsyncDispatch.mockReturnValue(dispatch);

  render(<JobsDashboard />);

  expect(
    await screen.findByText('The Dabus service is unavailable')
  ).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

  await waitFor(() => expect(dispatch).toHaveBeenCalledTimes(2));
  expect(
    await screen.findByText('Past Jobs (Recent Sync Activity)')
  ).toBeVisible();
  expect(getForwardToAction).toHaveBeenCalledTimes(2);
});
