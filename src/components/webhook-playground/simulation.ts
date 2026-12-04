export const endpoints = [
  'Order',
  'Category',
  'Company',
  'Customer',
  'Product',
] as const;
export type Endpoint = (typeof endpoints)[number];

export const commands = [
  'Update Order by Order Number',
  'Create Order',
  'Create Category',
  'Update Category by Name',
  'Create Company',
  'Update Company by Name',
  'Create Customer',
  'Update Customer by Email',
  'Create Product',
  'Update Product by SKU',
] as const;
export type Command = (typeof commands)[number];
export type RequestMethod = 'POST' | 'PUT';

type CommandConfiguration = {
  method: RequestMethod;
  template: Record<string, unknown>;
};

type EndpointConfiguration = {
  label: string;
  field: string;
  historyIdentifierField: string;
  defaultCommand: Command;
  commandOptions: Partial<Record<Command, CommandConfiguration>>;
};

export const endpointConfig: Record<Endpoint, EndpointConfiguration> = {
  Order: {
    label: 'Order Number',
    field: 'order_number',
    historyIdentifierField: 'order_number',
    defaultCommand: 'Update Order by Order Number',
    commandOptions: {
      'Update Order by Order Number': {
        method: 'PUT',
        template: { order_number: '', status: 'processing' },
      },
      'Create Order': {
        method: 'POST',
        template: {
          order_number: 'ORDER-1001',
          order_origin: 'commercetools',
          status: 'processing',
          currency: 'USD',
          total: 100,
          contact_email: 'customer@example.com',
          customer: {
            identifier: 'cust-1',
            email: 'customer@example.com',
            title: 'Mr',
            first_name: 'John',
            last_name: 'Doe',
            gender: 0,
            dob: '1990-01-01',
          },
        },
      },
    },
  },
  Category: {
    label: 'Category Name',
    field: 'name',
    historyIdentifierField: 'code',
    defaultCommand: 'Create Category',
    commandOptions: {
      'Create Category': {
        method: 'POST',
        template: {
          parent_code: null,
          name: 'Hats',
          code: 'hats',
          position: 1,
        },
      },
      'Update Category by Name': {
        method: 'PUT',
        template: { code: 'hats', name: 'Hats', position: 1 },
      },
    },
  },
  Company: {
    label: 'Company Name',
    field: 'name',
    historyIdentifierField: 'name',
    defaultCommand: 'Update Company by Name',
    commandOptions: {
      'Create Company': {
        method: 'POST',
        template: {
          name: 'Acme Corp',
          email: 'contact@acme.com',
          country: 'US',
        },
      },
      'Update Company by Name': {
        method: 'PUT',
        template: {
          name: 'Acme Corp',
          email: 'contact@acme.com',
          country: 'US',
        },
      },
    },
  },
  Customer: {
    label: 'Customer Email',
    field: 'email',
    historyIdentifierField: 'email',
    defaultCommand: 'Update Customer by Email',
    commandOptions: {
      'Create Customer': {
        method: 'POST',
        template: {
          identifier: 'cust-1',
          email: 'jane@example.com',
          title: 'Ms',
          first_name: 'Jane',
          last_name: 'Doe',
          gender: 0,
          dob: '1990-01-01',
        },
      },
      'Update Customer by Email': {
        method: 'PUT',
        template: {
          identifier: 'cust-1',
          email: 'jane@example.com',
          title: 'Ms',
          first_name: 'Jane',
          last_name: 'Doe',
          gender: 0,
          dob: '1990-01-01',
        },
      },
    },
  },
  Product: {
    label: 'Product SKU',
    field: 'sku',
    historyIdentifierField: 'sku',
    defaultCommand: 'Update Product by SKU',
    commandOptions: {
      'Create Product': {
        method: 'POST',
        template: { sku: 'SKU-001', name: 'Sample Product', price: 99.95 },
      },
      'Update Product by SKU': {
        method: 'PUT',
        template: { sku: 'SKU-001', name: 'Sample Product', price: 99.95 },
      },
    },
  },
};

export const commandsForEndpoint = (endpoint: Endpoint): Command[] =>
  Object.keys(endpointConfig[endpoint].commandOptions) as Command[];

export const getCommandConfiguration = (
  endpoint: Endpoint,
  command: Command
): CommandConfiguration => {
  const configuration = endpointConfig[endpoint].commandOptions[command];
  if (!configuration)
    throw new Error(`${command} is not valid for ${endpoint}`);
  return configuration;
};

export const isCommandForEndpoint = (
  endpoint: Endpoint,
  command: string
): command is Command =>
  commandsForEndpoint(endpoint).some((available) => available === command);

export const commandValueField: Record<Command, string> = {
  'Update Order by Order Number': 'status',
  'Create Order': 'status',
  'Create Category': 'name',
  'Update Category by Name': 'name',
  'Create Company': 'name',
  'Update Company by Name': 'name',
  'Create Customer': 'email',
  'Update Customer by Email': 'email',
  'Create Product': 'sku',
  'Update Product by SKU': 'sku',
};

export type SimulationRequest = {
  method: RequestMethod;
  endpoint: Endpoint;
  command: Command;
  identifier: string;
  body: Record<string, unknown>;
  queryParams: Record<string, string>;
};
