export const endpoints = [
  'Order',
  'Category',
  'Company',
  'Customer',
  'Product',
] as const;
export type Endpoint = (typeof endpoints)[number];
export const commands = ['Status', 'Name', 'Email', 'SKU'] as const;
export type Command = (typeof commands)[number];

export const endpointConfig: Record<
  Endpoint,
  {
    command: Command;
    field: string;
    label: string;
    template: Record<string, unknown>;
  }
> = {
  Order: {
    command: 'Status',
    field: 'order_number',
    label: 'Order Number',
    template: { order_number: '', status: 'processing' },
  },
  Category: {
    command: 'Name',
    field: 'name',
    label: 'Category Name',
    template: { code: 'cat-01', name: '', position: 1 },
  },
  Company: {
    command: 'Name',
    field: 'name',
    label: 'Company Name',
    template: { name: '', email: 'contact@company.com', country: 'US' },
  },
  Customer: {
    command: 'Email',
    field: 'email',
    label: 'Customer Email',
    template: { email: '', first_name: 'Jane', last_name: 'Doe' },
  },
  Product: {
    command: 'SKU',
    field: 'sku',
    label: 'Product SKU',
    template: { sku: '', name: 'Sample Product', price: 99.95 },
  },
};

export type SimulationRequest = {
  method: 'POST' | 'PUT';
  endpoint: Endpoint;
  command: Command;
  identifier: string;
  body: Record<string, unknown>;
  queryParams: Record<string, string>;
};
