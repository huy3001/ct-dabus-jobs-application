import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router-dom';
import { Context } from '@commercetools-frontend/application-shell-connectors';
import { actions, useAsyncDispatch } from '@commercetools-frontend/sdk';
import WebhookPlayground from './webhook-playground';
import WebhookHistory from './webhook-history';

jest.mock('@commercetools-frontend/sdk', () => {
  const actual: typeof import('@commercetools-frontend/sdk') =
    jest.requireActual('@commercetools-frontend/sdk');
  return { ...actual, useAsyncDispatch: jest.fn() };
});

const post = jest.spyOn(actions.forwardTo, 'post');
const dispatch = jest.fn();
const renderComponent = (component: React.ReactNode) =>
  render(
    <IntlProvider locale="en">
      <MemoryRouter>
        <Context.Provider
          value={{
            project: { key: 'test-project' },
            environment: {
              dabusServiceUrl: 'https://service.example/service/',
            },
          }}
        >
          {component}
        </Context.Provider>
      </MemoryRouter>
    </IntlProvider>
  );
const choose = (label: string, value: string) => {
  fireEvent.keyDown(screen.getByLabelText(label), { key: 'ArrowDown' });
  fireEvent.click(screen.getByRole('option', { name: value }));
};

beforeEach(() => {
  localStorage.clear();
  jest.mocked(useAsyncDispatch).mockReturnValue(dispatch);
  dispatch.mockReset();
  post.mockClear();
});

it.each([
  ['Order', 'Order Number', 'order_number', 'Order', 'Status (recommended)'],
  ['Category', 'Category Name', 'name', 'Category', 'Name (recommended)'],
  ['Company', 'Company Name', 'name', 'Company', 'Name (recommended)'],
  ['Customer', 'Customer Email', 'email', 'Customer', 'Email (recommended)'],
  ['Product', 'Product SKU', 'sku', 'Product', 'SKU (recommended)'],
])(
  'switches to %s and synchronizes its identifier',
  (endpoint, label, field, selected, recommended) => {
    renderComponent(<WebhookPlayground />);
    if (endpoint !== 'Order') choose('Endpoint', endpoint);
    expect(screen.getByText(recommended)).toBeVisible();
    fireEvent.change(screen.getByLabelText(`${label} (required)`), {
      target: { value: 'sample/value' },
    });
    expect(
      JSON.parse((screen.getByLabelText('Body') as HTMLTextAreaElement).value)[
        field
      ]
    ).toBe('sample/value');
    expect(
      screen.getByText(
        endpoint === 'Order'
          ? '/webhooks/dabus'
          : `/${selected.toLowerCase()}/sample%2Fvalue`
      )
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled();
  }
);

it('sends an order and stores its result for the history tab', async () => {
  dispatch.mockResolvedValue({
    status: 200,
    endpoint: 'Order',
    identifier: 'order-1',
    outcome: 'updated',
    updatedEntity: { id: 'id-1', lastModifiedAt: '2026-11-28T02:00:00.000Z' },
  });
  const rendered = renderComponent(<WebhookPlayground />);
  fireEvent.change(screen.getByLabelText('Order Number (required)'), {
    target: { value: 'order-1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('200')).toBeVisible();
  expect(post).toHaveBeenCalledWith({
    uri: 'https://service.example/service/api/dabus/simulate-webhook',
    payload: {
      method: 'POST',
      endpoint: 'Order',
      command: 'Status',
      identifier: 'order-1',
      body: { order_number: 'order-1', status: 'processing' },
      queryParams: {},
    },
    includeUserPermissions: true,
  });
  rendered.unmount();
  renderComponent(<WebhookHistory />);
  expect(screen.getByRole('link', { name: 'View order' })).toHaveAttribute(
    'href',
    '/test-project/orders/id-1'
  );
  expect(screen.getByText('Status: processing')).toBeVisible();
  await waitFor(() => expect(screen.getByLabelText('Page')).toHaveValue(1));
});

it.each([
  ['Order', 'Order Number', 'POST', 'Status'],
  ['Category', 'Category Name', 'PUT', 'Name'],
  ['Company', 'Company Name', 'PUT', 'Name'],
  ['Customer', 'Customer Email', 'PUT', 'Email'],
  ['Product', 'Product SKU', 'PUT', 'SKU'],
])(
  'sends %s through the POST proxy',
  async (endpoint, label, method, command) => {
    dispatch.mockResolvedValue({ status: 200, outcome: 'updated' });
    renderComponent(<WebhookPlayground />);
    if (endpoint !== 'Order') choose('Endpoint', endpoint);
    fireEvent.change(screen.getByLabelText(`${label} (required)`), {
      target: { value: 'sample' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('200')).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({
        uri: 'https://service.example/service/api/dabus/simulate-webhook',
        payload: expect.objectContaining({
          method,
          endpoint,
          command,
          identifier: 'sample',
          queryParams: {},
        }),
      })
    );
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          method: 'POST',
          uri: '/proxy/forward-to',
          headers: expect.objectContaining({
            'X-Forward-To':
              'https://service.example/service/api/dabus/simulate-webhook',
          }),
        }),
      })
    );
  }
);

it('adds and sends query parameters and prevents invalid JSON', async () => {
  dispatch.mockResolvedValue({ status: 200, response: { name: 'test' } });
  renderComponent(<WebhookPlayground />);
  choose('Endpoint', 'Category');
  choose('Command', 'Email');
  fireEvent.change(screen.getByLabelText('Category Name (required)'), {
    target: { value: 'cat' },
  });
  fireEvent.click(screen.getByText('Query Parameter Values (optional)'));
  fireEvent.click(screen.getByRole('button', { name: 'Add new' }));
  expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Key'), {
    target: { value: 'locale' },
  });
  fireEvent.change(screen.getByLabelText('Value'), {
    target: { value: 'en' },
  });
  fireEvent.change(screen.getByLabelText('Body'), { target: { value: '{' } });
  expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Reset body' }));
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('200')).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    expect.objectContaining({
      payload: expect.objectContaining({
        endpoint: 'Category',
        command: 'Email',
        queryParams: { locale: 'en' },
      }),
    })
  );
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  expect(screen.queryByLabelText('Key')).not.toBeInTheDocument();
});

it('records structured HTTP errors and network failures', async () => {
  dispatch
    .mockRejectedValueOnce({
      body: { status: 404, message: 'Not found' },
    })
    .mockRejectedValueOnce({ statusCode: 0, message: 'Offline' });
  renderComponent(<WebhookPlayground />);
  choose('Endpoint', 'Product');
  fireEvent.change(screen.getByLabelText('Product SKU (required)'), {
    target: { value: 'sku' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('404')).toBeVisible();
  expect(screen.getByText(/Not found/)).toBeVisible();
  expect(
    JSON.parse(
      localStorage.getItem('dabus_webhook_history_test-project') || '[]'
    )
  ).toMatchObject([
    { endpoint: 'Product', command: 'SKU', identifier: 'sku', httpStatus: 404 },
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('Network error')).toBeVisible();
  expect(
    JSON.parse(
      localStorage.getItem('dabus_webhook_history_test-project') || '[]'
    )
  ).toMatchObject([
    { endpoint: 'Product', httpStatus: null },
    { endpoint: 'Product', httpStatus: 404 },
  ]);
});

it('displays and records returned non-200 responses', async () => {
  dispatch.mockResolvedValue({
    status: 429,
    endpoint: 'Company',
    outcome: 'failed',
    message: 'Rate limited',
    updatedEntity: null,
  });
  renderComponent(<WebhookPlayground />);
  choose('Endpoint', 'Company');
  fireEvent.change(screen.getByLabelText('Company Name (required)'), {
    target: { value: 'company' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('429')).toBeVisible();
  expect(screen.getByText(/Rate limited/)).toBeVisible();
  expect(
    JSON.parse(
      localStorage.getItem('dabus_webhook_history_test-project') || '[]'
    )
  ).toMatchObject([{ httpStatus: 429 }]);
});

it('filters and paginates history, preserving legacy order entries', async () => {
  const entries = Array.from({ length: 25 }, (_, index) => ({
    id: `id-${index}`,
    endpoint: index % 2 ? 'Product' : 'Category',
    command: index % 2 ? 'SKU' : 'Name',
    identifier: `item-${index}`,
    changedValue: `item-${index}`,
    httpStatus: 200,
    updatedAt: '2026-11-27T02:00:00.000Z',
    ctResourceId: null,
  }));
  localStorage.setItem(
    'dabus_webhook_history_test-project',
    JSON.stringify([
      {
        id: 'old',
        orderNumber: 'legacy-order',
        orderId: 'old-id',
        changedStatus: 'shipped',
        httpStatus: 200,
        updatedAt: '2026-11-27T02:00:00.000Z',
        outcome: 'unchanged',
      },
      ...entries,
    ])
  );
  renderComponent(<WebhookHistory />);
  expect(screen.getByText('legacy-order')).toBeVisible();
  await waitFor(() => expect(screen.getByLabelText('Page')).toHaveValue(1));
  choose('Endpoint Filter', 'Category');
  expect(screen.getByText('Category Name')).toBeVisible();
  expect(screen.getByText('item-0')).toBeVisible();
  expect(screen.queryByText('item-1')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  await waitFor(() => expect(screen.getByText('item-20')).toBeVisible());
  choose('Items per page', '20');
  expect(screen.getByText('item-0')).toBeVisible();
  expect(screen.getByText('item-24')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Clear history' }));
  expect(localStorage.getItem('dabus_webhook_history_test-project')).toBeNull();
});
