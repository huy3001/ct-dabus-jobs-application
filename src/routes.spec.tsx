/// <reference types="jest" />
/// <reference types="@testing-library/jest-dom" />

import { render, screen } from '@testing-library/react';
import { Context } from '@commercetools-frontend/application-shell-connectors';
import ApplicationRoutes from './routes';

jest.mock('./components/jobs-dashboard', () => () => <div>Jobs dashboard</div>);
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
