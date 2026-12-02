/// <reference types="jest" />
/// <reference types="@testing-library/jest-dom" />

import { fireEvent, render, screen } from '@testing-library/react';
import { Context } from '@commercetools-frontend/application-shell-connectors';
import ApplicationRoutes from './routes';

jest.mock('./components/jobs-dashboard', () => () => <div>Jobs dashboard</div>);
jest.mock('./components/webhook-playground/webhook-playground', () => () => (
  <div>Playground content</div>
));
jest.mock('./components/webhook-playground/webhook-history', () => () => (
  <div>History content</div>
));
jest.mock('@commercetools-frontend/application-components', () => ({
  PageUnauthorized: () => <div>Access denied</div>,
}));

const renderWithPermissions = (permissions: Record<string, boolean>) =>
  render(
    <Context.Provider
      value={{ permissions, user: null, actionRights: null, dataFences: null }}
    >
      <ApplicationRoutes />
    </Context.Provider>
  );

it.each(['canViewDabusJobs', 'canManageDabusJobs'])(
  'allows users with %s',
  (permission) => {
    renderWithPermissions({ [permission]: true });
    expect(screen.getByText('Jobs dashboard')).toBeVisible();
  }
);

it('denies access without the Dabus Jobs permission', () => {
  renderWithPermissions({ canViewOrders: true });
  expect(screen.getByText('Access denied')).toBeVisible();
  expect(screen.queryByText('Jobs dashboard')).not.toBeInTheDocument();
});

it('allows managers to switch between the playground and jobs', () => {
  renderWithPermissions({ canManageDabusJobs: true });
  expect(
    screen.getByRole('heading', { name: 'Dabus Jobs', level: 1 })
  ).toBeVisible();
  const jobs = screen.getByRole('button', { name: 'Scheduled Jobs' });
  const playground = screen.getByRole('button', { name: 'Webhook Playground' });
  expect(jobs).toHaveAttribute('aria-current', 'page');
  expect(playground).not.toHaveAttribute('aria-current');
  fireEvent.click(playground);
  expect(screen.getByText('Playground content')).toBeVisible();
  expect(playground).toHaveAttribute('aria-current', 'page');
  expect(jobs).not.toHaveAttribute('aria-current');
  fireEvent.click(screen.getByRole('button', { name: 'Webhook History' }));
  expect(screen.getByText('History content')).toBeVisible();
  fireEvent.click(jobs);
  expect(screen.getByText('Jobs dashboard')).toBeVisible();
});

it('denies the playground to view-only users', () => {
  renderWithPermissions({ canViewDabusJobs: true });
  fireEvent.click(screen.getByRole('button', { name: 'Webhook Playground' }));
  expect(screen.getByText('Access denied')).toBeVisible();
  expect(screen.queryByText('Playground content')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Webhook History' }));
  expect(screen.getByText('Access denied')).toBeVisible();
  expect(screen.queryByText('History content')).not.toBeInTheDocument();
});
