import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router-dom';
import { Context } from '@commercetools-frontend/application-shell-connectors';
import { actions, useAsyncDispatch } from '@commercetools-frontend/sdk';
import WebhookPlayground from './webhook-playground';

jest.mock('@commercetools-frontend/sdk', () => {
  const actual: typeof import('@commercetools-frontend/sdk') =
    jest.requireActual('@commercetools-frontend/sdk');
  return { ...actual, useAsyncDispatch: jest.fn() };
});

const post = jest.spyOn(actions.forwardTo, 'post');
const dispatch = jest.fn();
const renderPlayground = (projectKey = 'test-project') =>
  render(
    <IntlProvider locale="en">
      <MemoryRouter>
        <Context.Provider
          value={{
            project: { key: projectKey },
            environment: {
              dabusServiceUrl: 'https://service.example/service/',
            },
          }}
        >
          <WebhookPlayground />
        </Context.Provider>
      </MemoryRouter>
    </IntlProvider>
  );

beforeEach(() => {
  localStorage.clear();
  jest.mocked(useAsyncDispatch).mockReturnValue(dispatch);
  dispatch.mockReset();
  post.mockClear();
});

it('synchronizes fields and JSON, validates, beautifies and resets', () => {
  renderPlayground();
  const body = screen.getByLabelText('Body');
  const order = screen.getByLabelText('Order Number (required)');
  fireEvent.change(order, { target: { value: 'order-1' } });
  fireEvent.change(screen.getByLabelText('Tracking Number (optional)'), {
    target: { value: 'tracking-1' },
  });
  expect(JSON.parse((body as HTMLTextAreaElement).value)).toEqual({
    order_number: 'order-1',
    status: 'processing',
    tracking_number: 'tracking-1',
  });
  fireEvent.keyDown(screen.getByLabelText('Dabus Status'), {
    key: 'ArrowDown',
  });
  fireEvent.click(screen.getByText('shipped'));
  expect(JSON.parse((body as HTMLTextAreaElement).value).status).toBe(
    'shipped'
  );

  fireEvent.change(body, {
    target: {
      value: '{"order_number":"order-2","status":"pending","extra":1}',
    },
  });
  expect(order).toHaveValue('order-2');
  fireEvent.click(screen.getByRole('button', { name: 'Beautify' }));
  expect(body).toHaveValue(
    JSON.stringify(
      { order_number: 'order-2', status: 'pending', extra: 1 },
      null,
      2
    )
  );
  fireEvent.change(order, { target: { value: 'order-3' } });
  expect(JSON.parse((body as HTMLTextAreaElement).value).extra).toBe(1);

  fireEvent.change(body, { target: { value: '{' } });
  expect(order).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(screen.getByText(/Enter a JSON object/)).toBeVisible();
  expect(dispatch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  expect(order).toHaveValue('');
  expect(JSON.parse((body as HTMLTextAreaElement).value)).toEqual({
    order_number: '',
    status: 'processing',
  });
});

it('sends the payload through the proxy and shows the returned response', async () => {
  dispatch.mockResolvedValue({
    status: 200,
    orderNumber: 'order-1',
    outcome: 'updated',
    message: 'Order updated',
    updatedOrder: { id: 'id-1' },
  });
  renderPlayground();
  expect(screen.getByText(/Click Send to trigger/)).toBeVisible();
  fireEvent.change(screen.getByLabelText('Order Number (required)'), {
    target: { value: 'order-1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('200')).toBeVisible();
  expect(screen.getByText(/"outcome": "updated"/)).toBeVisible();
  const link = screen.getByRole('link', { name: 'View order' });
  expect(link).toHaveAttribute('href', '/test-project/orders/id-1');
  expect(
    within(screen.getByRole('row', { name: /order-1/ })).getByRole('link', {
      name: 'View order',
    })
  ).toBeVisible();
  expect(
    JSON.parse(
      localStorage.getItem('dabus_webhook_history_test-project') || '[]'
    )
  ).toMatchObject([
    {
      orderNumber: 'order-1',
      orderId: 'id-1',
      changedStatus: 'processing',
      httpStatus: 200,
      outcome: 'updated',
    },
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  expect(screen.getByRole('link', { name: 'View order' })).toBeVisible();
  expect(post).toHaveBeenCalledWith({
    uri: 'https://service.example/service/api/dabus/simulate-webhook',
    payload: { order_number: 'order-1', status: 'processing' },
    includeUserPermissions: true,
  });
});

it('paginates stored entries and resets the page when page size changes', async () => {
  const entries = Array.from({ length: 35 }, (_, index) => ({
    id: `id-${index}`,
    orderNumber: `order-${index}`,
    orderId: `order-id-${index}`,
    changedStatus: 'processing',
    httpStatus: 200,
    updatedAt: '2026-11-27T02:00:00.000Z',
    outcome: 'updated',
  }));
  localStorage.setItem(
    'dabus_webhook_history_test-project',
    JSON.stringify(entries)
  );
  renderPlayground();
  expect(screen.getByText('order-0')).toBeVisible();
  expect(screen.getByText('order-9')).toBeVisible();
  expect(screen.queryByText('order-10')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  await waitFor(() => expect(screen.getByText('order-10')).toBeVisible());
  expect(screen.queryByText('order-0')).not.toBeInTheDocument();
  fireEvent.keyDown(screen.getByLabelText('Items per page'), {
    key: 'ArrowDown',
  });
  fireEvent.click(screen.getByText('20'));
  expect(screen.getByText('order-0')).toBeVisible();
  expect(screen.getByText('order-19')).toBeVisible();
  expect(screen.queryByText('order-20')).not.toBeInTheDocument();
  fireEvent.keyDown(screen.getByLabelText('Items per page'), {
    key: 'ArrowDown',
  });
  fireEvent.click(screen.getByText('30'));
  expect(screen.getByText('order-29')).toBeVisible();
  expect(screen.queryByText('order-30')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  await waitFor(() => expect(screen.getByText('order-30')).toBeVisible());
  expect(screen.queryByText('order-29')).not.toBeInTheDocument();
});

it('keeps history project-scoped and clears only the current project', () => {
  localStorage.setItem('dabus_webhook_history_another-project', '[]');
  renderPlayground();
  expect(screen.getByText('No webhook requests triggered yet.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Clear history' }));
  expect(localStorage.getItem('dabus_webhook_history_another-project')).toBe(
    '[]'
  );
});

it('reports storage failures without misreporting a successful webhook', async () => {
  const setItem = jest
    .mocked(localStorage.setItem)
    .mockImplementationOnce(() => {
      throw new Error('Storage unavailable');
    });
  dispatch.mockResolvedValue({
    status: 200,
    orderNumber: 'order-1',
    outcome: 'updated',
    updatedOrder: { id: 'id-1' },
  });
  renderPlayground();
  fireEvent.change(screen.getByLabelText('Order Number (required)'), {
    target: { value: 'order-1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('200')).toBeVisible();
  expect(setItem).toHaveBeenCalled();
  expect(
    screen.getByText('Could not save webhook history to browser storage.')
  ).toBeVisible();
  expect(screen.getByRole('link', { name: 'View order' })).toBeVisible();
});

it.each([400, 500])('shows the HTTP %s error body', async (statusCode) => {
  dispatch.mockRejectedValue({
    statusCode,
    message: 'Request failed',
    body: { status: statusCode, message: 'Request failed' },
  });
  renderPlayground();
  fireEvent.change(screen.getByLabelText('Order Number (required)'), {
    target: { value: 'order-1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText(String(statusCode))).toBeVisible();
  expect(screen.getByText(/"message": "Request failed"/)).toBeVisible();
  expect(
    JSON.parse(
      localStorage.getItem('dabus_webhook_history_test-project') || '[]'
    )
  ).toMatchObject([{ httpStatus: statusCode, orderId: null }]);
});

it('does not present a network failure as an HTTP status', async () => {
  dispatch.mockRejectedValue({ statusCode: 0, message: 'Network unavailable' });
  renderPlayground();
  fireEvent.change(screen.getByLabelText('Order Number (required)'), {
    target: { value: 'order-1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('Network error')).toBeVisible();
  expect(screen.getByText(/Network unavailable/)).toBeVisible();
  expect(localStorage.getItem('dabus_webhook_history_test-project')).toBeNull();
});

it('keeps only the latest 200 responses and persists clearing history', async () => {
  const entries = Array.from({ length: 200 }, (_, index) => ({
    id: `id-${index}`,
    orderNumber: `order-${index}`,
    orderId: null,
    changedStatus: 'pending',
    httpStatus: 200,
    updatedAt: '2026-11-27T02:00:00.000Z',
    outcome: 'unchanged',
  }));
  localStorage.setItem(
    'dabus_webhook_history_test-project',
    JSON.stringify(entries)
  );
  dispatch.mockResolvedValue({
    status: 200,
    orderNumber: 'new-order',
    outcome: 'unchanged',
    updatedOrder: {
      id: 'order-id',
      lastModifiedAt: '2026-11-28T02:00:00.000Z',
    },
  });
  renderPlayground();
  fireEvent.change(screen.getByLabelText('Order Number (required)'), {
    target: { value: 'new-order' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('new-order')).toBeVisible();
  const stored = JSON.parse(
    localStorage.getItem('dabus_webhook_history_test-project') || '[]'
  );
  expect(stored).toHaveLength(200);
  expect(stored[0]).toMatchObject({
    orderNumber: 'new-order',
    updatedAt: '2026-11-28T02:00:00.000Z',
    outcome: 'unchanged',
  });
  expect(stored[199].orderNumber).toBe('order-198');
  fireEvent.click(screen.getByRole('button', { name: 'Clear history' }));
  expect(localStorage.getItem('dabus_webhook_history_test-project')).toBeNull();
  expect(screen.getByText('No webhook requests triggered yet.')).toBeVisible();
});
