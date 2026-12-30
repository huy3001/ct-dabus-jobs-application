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
  [
    'Shipment',
    'Create Shipment',
    '/shipment',
    {
      order_number: 'ORD-VERIFY-01',
      tracking_number: 'TRK-2026-001',
      carrier: 'DHL',
      status: 'shipped',
      items: [{ sku: 'HOOK-900', qty: 1 }],
    },
  ],
  [
    'Attribute',
    'Create Attribute',
    '/attribute',
    { type: 'text', code: 'material', label: 'Material' },
  ],
  [
    'Inventory Source',
    'Create Inventory Source',
    '/inventory-source',
    {
      code: 'default-warehouse',
      name: 'Default Warehouse',
      description: 'Primary inventory supply warehouse',
      email: 'warehouse@example.com',
      contact_name: 'John Doe',
      country_id: 'US',
      region_code: 'CA',
      city: 'Los Angeles',
      street: '123 Supply Way',
      postcode: '90001',
      phone: '+1-555-0100',
    },
  ],
  [
    'Inventory Item',
    'Create Inventory Entry',
    '/inventory-source/default-warehouse/item',
    { sku: 'j234-wx-2015', source_code: 'default-warehouse', quantity: 100 },
  ],
])(
  'creates %s with its template and preview',
  async (endpoint, command, path, body) => {
    dispatch.mockResolvedValue({
      status: 200,
      outcome: 'created',
      updatedEntity: { id: 'resource-id' },
    });
    renderComponent(<WebhookPlayground />);
    choose('Endpoint', endpoint);
    expect(screen.getByText(`${command} (recommended)`)).toBeVisible();
    expect(screen.getByText(path)).toBeVisible();
    expect(
      JSON.parse((screen.getByLabelText('Body') as HTMLTextAreaElement).value)
    ).toEqual(body);
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('200')).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          method: 'POST',
          endpoint,
          command,
          body,
        }),
      })
    );
  }
);

it.each([
  [
    'Shipment',
    'Update Shipment by Tracking Number',
    'Tracking Number (required)',
    '/shipment/material',
  ],
  [
    'Attribute',
    'Update Attribute by Code',
    'Attribute Code (required)',
    '/attribute/material',
  ],
  [
    'Inventory Source',
    'Update Inventory Source by Code',
    'Source Code (required)',
    '/inventory-source/material',
  ],
])('switches %s to its update command', (endpoint, command, label, path) => {
  renderComponent(<WebhookPlayground />);
  choose('Endpoint', endpoint);
  fireEvent.click(screen.getByRole('button', { name: 'PUT' }));
  expect(screen.getByText(command)).toBeVisible();
  fireEvent.change(screen.getByLabelText(label), {
    target: { value: 'material' },
  });
  expect(screen.getByText(path)).toBeVisible();
  fireEvent.keyDown(screen.getByLabelText('Command'), { key: 'ArrowDown' });
  expect(
    screen.queryByRole('option', { name: 'Create Product' })
  ).not.toBeInTheDocument();
});

it('synchronizes inventory source and SKU in update preview and payload', async () => {
  dispatch.mockResolvedValue({ status: 200, outcome: 'updated' });
  renderComponent(<WebhookPlayground />);
  choose('Endpoint', 'Inventory Item');
  fireEvent.change(screen.getByLabelText('Source Code (required)'), {
    target: { value: 'east warehouse' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'PUT' }));
  fireEvent.change(screen.getByLabelText('Source Code (required)'), {
    target: { value: 'east warehouse' },
  });
  fireEvent.change(screen.getByLabelText('Product SKU (required)'), {
    target: { value: 'sku/1' },
  });
  expect(
    screen.getByText('/inventory-source/east%20warehouse/item/sku%2F1')
  ).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('200')).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    expect.objectContaining({
      payload: expect.objectContaining({
        method: 'PUT',
        endpoint: 'Inventory Item',
        identifier: 'sku/1',
        body: expect.objectContaining({
          sku: 'sku/1',
          source_code: 'east warehouse',
        }),
      }),
    })
  );
});

it.each([
  [
    'Shipment',
    'Create Shipment',
    'View order deliveries',
    '/test-project/orders/id/general',
  ],
  [
    'Attribute',
    'Create Attribute',
    'View product types',
    '/test-project/settings/product-types',
  ],
  [
    'Inventory Source',
    'Create Inventory Source',
    'View channels',
    '/test-project/settings/project/channels',
  ],
  [
    'Inventory Item',
    'Create Inventory Entry',
    'View products',
    '/test-project/products',
  ],
])(
  'filters %s history and links to the resource list',
  async (endpoint, command, label, path) => {
    localStorage.setItem(
      'dabus_webhook_history_test-project',
      JSON.stringify([
        {
          id: 'one',
          endpoint,
          command,
          identifier: 'test',
          changedValue: 'test',
          httpStatus: 200,
          updatedAt: '2026-11-27T02:00:00.000Z',
          ctResourceId: 'id',
        },
      ])
    );
    renderComponent(<WebhookHistory />);
    await waitFor(() => expect(screen.getByLabelText('Page')).toHaveValue(1));
    choose('Endpoint Filter', endpoint);
    expect(screen.getByRole('link', { name: label })).toHaveAttribute(
      'href',
      path
    );
  }
);

it.each([
  ['Order', 'Update Order by Order Number', 'Create Order'],
  ['Category', 'Create Category', 'Update Category by Name'],
  ['Company', 'Update Company by Name', 'Create Company'],
  ['Customer', 'Update Customer by Email', 'Create Customer'],
  ['Product', 'Update Product by SKU', 'Create Product'],
])(
  'filters commands to %s and syncs method selection',
  (endpoint, initial, other) => {
    renderComponent(<WebhookPlayground />);
    if (endpoint !== 'Order') choose('Endpoint', endpoint);
    expect(screen.getByText(`${initial} (recommended)`)).toBeVisible();
    fireEvent.keyDown(screen.getByLabelText('Command'), { key: 'ArrowDown' });
    const options = screen
      .getAllByRole('option')
      .map((option) => option.textContent?.replace(' (recommended)', ''));
    expect(options).toContain(initial);
    expect(options).toContain(other);
    expect(
      options.filter((option) => option?.includes('Category'))
    ).toHaveLength(endpoint === 'Category' ? 2 : 0);

    const method = endpoint === 'Category' ? 'PUT' : 'POST';
    const nextCommand =
      endpoint === 'Category' ? 'Update Category by Name' : other;
    fireEvent.click(screen.getByRole('button', { name: method }));
    expect(screen.getAllByText(nextCommand).length).toBeGreaterThan(0);
    const hasIdentifier = screen.queryByLabelText(/required/) !== null;
    expect(hasIdentifier).toBe(method === 'PUT');
  }
);

it.each([
  [
    'Order',
    'Create Order',
    {
      order_number: 'ORDER-1001',
      order_origin: 'commercetools',
      status: 'pending',
      currency: 'USD',
      total: 100,
      customer: { identifier: '', email: 'customer@example.com' },
    },
  ],
  [
    'Company',
    'Create Company',
    {
      identifier: 'acme-corp',
      name: 'Acme Corp',
      email: 'contact@acme.com',
      status: 'Active',
      associates: [
        {
          email: 'jane@example.com',
          roles: ['admin', 'buyer'],
        },
      ],
    },
  ],
  [
    'Customer',
    'Create Customer',
    {
      identifier: 'Secret123!',
      email: 'jane@example.com',
      first_name: 'Jane',
      last_name: 'Doe',
    },
  ],
  [
    'Product',
    'Create Product',
    { sku: 'SKU-001', name: 'Sample Product', price: 99.95, currency: 'USD' },
  ],
])('uses the requested Create %s template', (endpoint, command, expected) => {
  renderComponent(<WebhookPlayground />);
  if (endpoint !== 'Order') choose('Endpoint', endpoint);
  choose('Command', command);
  expect(
    JSON.parse((screen.getByLabelText('Body') as HTMLTextAreaElement).value)
  ).toEqual(expected);
});

it('uses the requested Update Company by Name template', () => {
  renderComponent(<WebhookPlayground />);
  choose('Endpoint', 'Company');
  choose('Command', 'Update Company by Name (recommended)');

  expect(
    JSON.parse((screen.getByLabelText('Body') as HTMLTextAreaElement).value)
  ).toEqual({
    name: 'Acme Corp',
    email: 'contact@acme.com',
    country: 'US',
    associates: [
      {
        email: 'jane@example.com',
        roles: ['admin', 'buyer'],
      },
    ],
  });
});

it.each([
  ['Order', 'Create Order', 'order_number', 'ORDER-1001'],
  ['Shipment', 'Create Shipment', 'tracking_number', 'TRK-2026-001'],
  ['Category', 'Create Category', 'code', 'hats'],
  ['Company', 'Create Company', 'identifier', 'acme-corp'],
  ['Customer', 'Create Customer', 'email', 'jane@example.com'],
  ['Product', 'Create Product', 'sku', 'SKU-001'],
])(
  'dispatches Create %s using the POST proxy endpoint',
  async (endpoint, command, identifierField, identifier) => {
    dispatch.mockResolvedValue({
      status: 200,
      endpoint,
      outcome: 'created',
      updatedEntity: { id: 'resource-1' },
    });
    renderComponent(<WebhookPlayground />);
    if (endpoint !== 'Order') choose('Endpoint', endpoint);
    if (endpoint !== 'Category' && endpoint !== 'Shipment')
      choose('Command', command);
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('200')).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({
        uri: 'https://service.example/service/api/dabus/simulate-webhook',
        payload: expect.objectContaining({
          method: 'POST',
          endpoint,
          command,
          identifier,
          body: expect.objectContaining({ [identifierField]: identifier }),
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
    expect(
      JSON.parse(
        localStorage.getItem('dabus_webhook_history_test-project') || '[]'
      )
    ).toMatchObject([{ endpoint, ctResourceId: 'resource-1' }]);
  }
);

it.each([
  ['Order', 'Order Number', 'Update Order by Order Number'],
  ['Shipment', 'Tracking Number', 'Update Shipment by Tracking Number'],
  ['Category', 'Category Name', 'Update Category by Name'],
  ['Company', 'Company Name', 'Update Company by Name'],
  ['Customer', 'Customer Email', 'Update Customer by Email'],
  ['Product', 'Product SKU', 'Update Product by SKU'],
])(
  'dispatches Update %s with its identifier through POST',
  async (endpoint, identifierLabel, command) => {
    dispatch.mockResolvedValue({ status: 200, outcome: 'updated' });
    renderComponent(<WebhookPlayground />);
    if (endpoint !== 'Order') choose('Endpoint', endpoint);
    if (endpoint === 'Shipment')
      fireEvent.click(screen.getByRole('button', { name: 'PUT' }));
    if (endpoint === 'Category') choose('Command', command);
    fireEvent.change(screen.getByLabelText(`${identifierLabel} (required)`), {
      target: { value: 'sample-identifier' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('200')).toBeVisible();
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({
        uri: 'https://service.example/service/api/dabus/simulate-webhook',
        payload: expect.objectContaining({
          method: 'PUT',
          endpoint,
          command,
          identifier: 'sample-identifier',
        }),
      })
    );
  }
);

it('synchronizes an updated Shipment tracking number and stores its order id', async () => {
  dispatch.mockResolvedValue({
    status: 200,
    outcome: 'updated',
    updatedEntity: { id: 'order-uuid' },
  });
  renderComponent(<WebhookPlayground />);
  choose('Endpoint', 'Shipment');
  fireEvent.click(screen.getByRole('button', { name: 'PUT' }));
  fireEvent.change(screen.getByLabelText('Tracking Number (required)'), {
    target: { value: 'TRK-UPDATED' },
  });
  expect(screen.getByText('/shipment/TRK-UPDATED')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('200')).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    expect.objectContaining({
      uri: 'https://service.example/service/api/dabus/simulate-webhook',
      payload: expect.objectContaining({
        method: 'PUT',
        endpoint: 'Shipment',
        command: 'Update Shipment by Tracking Number',
        identifier: 'TRK-UPDATED',
        body: expect.objectContaining({ tracking_number: 'TRK-UPDATED' }),
      }),
    })
  );
  expect(
    JSON.parse(
      localStorage.getItem('dabus_webhook_history_test-project') || '[]'
    )
  ).toMatchObject([
    {
      endpoint: 'Shipment',
      identifier: 'TRK-UPDATED',
      ctResourceId: 'order-uuid',
    },
  ]);
});

it('synchronizes update identifiers, query parameters, and JSON validity', async () => {
  dispatch.mockResolvedValue({ status: 200, response: { name: 'test' } });
  renderComponent(<WebhookPlayground />);
  choose('Endpoint', 'Category');
  choose('Command', 'Update Category by Name');
  fireEvent.change(screen.getByLabelText('Category Name (required)'), {
    target: { value: 'New Hats' },
  });
  expect(
    JSON.parse((screen.getByLabelText('Body') as HTMLTextAreaElement).value)
      .name
  ).toBe('New Hats');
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
        command: 'Update Category by Name',
        queryParams: { locale: 'en' },
      }),
    })
  );
});

it('links a created Category directly from Webhook History', async () => {
  dispatch.mockResolvedValue({
    status: 200,
    endpoint: 'Category',
    outcome: 'created',
    updatedEntity: { id: 'category-id' },
  });
  const rendered = renderComponent(<WebhookPlayground />);
  choose('Endpoint', 'Category');
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText('200')).toBeVisible();
  rendered.unmount();

  renderComponent(<WebhookHistory />);
  await waitFor(() => expect(screen.getByLabelText('Page')).toHaveValue(1));
  expect(screen.getByRole('link', { name: 'View category' })).toHaveAttribute(
    'href',
    '/test-project/categories/category-id'
  );
});

it.each([
  ['Order', 'Create Order', '/test-project/orders/resource-1', 'View order'],
  [
    'Shipment',
    'Create Shipment',
    '/test-project/orders/resource-1/general',
    'View order deliveries',
  ],
  [
    'Company',
    'Create Company',
    '/test-project/b2b-extension/business-units/resource-1/general',
    'View business unit',
  ],
  [
    'Customer',
    'Create Customer',
    '/test-project/customers/resource-1/general',
    'View customer',
  ],
  [
    'Product',
    'Create Product',
    '/test-project/products/resource-1/general',
    'View product',
  ],
])('links a created %s in history', async (endpoint, command, path, label) => {
  localStorage.setItem(
    'dabus_webhook_history_test-project',
    JSON.stringify([
      {
        id: 'history-id',
        endpoint,
        command,
        identifier: 'sample',
        changedValue: 'sample',
        httpStatus: 200,
        updatedAt: '2026-11-27T02:00:00.000Z',
        ctResourceId: 'resource-1',
      },
    ])
  );
  renderComponent(<WebhookHistory />);
  await waitFor(() => expect(screen.getByLabelText('Page')).toHaveValue(1));
  expect(screen.getByRole('link', { name: label })).toHaveAttribute(
    'href',
    path
  );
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
    {
      endpoint: 'Product',
      command: 'Update Product by SKU',
      identifier: 'sku',
      httpStatus: 404,
    },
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

it('filters and paginates history, preserving legacy order entries', async () => {
  const entries = Array.from({ length: 25 }, (_, index) => ({
    id: `id-${index}`,
    endpoint: index % 2 ? 'Product' : 'Category',
    command: index % 2 ? 'Update Product by SKU' : 'Update Category by Name',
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
