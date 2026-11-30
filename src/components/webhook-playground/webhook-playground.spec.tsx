import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { useApplicationContext } from '@commercetools-frontend/application-shell-connectors';
import { actions, useAsyncDispatch } from '@commercetools-frontend/sdk';
import WebhookPlayground from './webhook-playground';

jest.mock('@commercetools-frontend/application-shell-connectors', () => {
  const actual: typeof import('@commercetools-frontend/application-shell-connectors') =
    jest.requireActual('@commercetools-frontend/application-shell-connectors');
  return { ...actual, useApplicationContext: jest.fn() };
});

jest.mock('@commercetools-frontend/sdk', () => {
  const actual: typeof import('@commercetools-frontend/sdk') =
    jest.requireActual('@commercetools-frontend/sdk');
  return { ...actual, useAsyncDispatch: jest.fn() };
});

const post = jest.spyOn(actions.forwardTo, 'post');
const dispatch = jest.fn();
const renderPlayground = () =>
  render(
    <IntlProvider locale="en">
      <WebhookPlayground />
    </IntlProvider>
  );

beforeEach(() => {
  jest
    .mocked(useApplicationContext)
    .mockReturnValue('https://service.example/service/');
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
  expect(post).toHaveBeenCalledWith({
    uri: 'https://service.example/service/api/dabus/simulate-webhook',
    payload: { order_number: 'order-1', status: 'processing' },
    includeUserPermissions: true,
  });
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
});
