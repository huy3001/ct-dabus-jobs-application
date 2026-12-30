export const endpoints = [
  'Order',
  'Shipment',
  'Category',
  'Company',
  'Customer',
  'Product',
  'Attribute',
  'Inventory Source',
  'Inventory Item',
] as const;
export type Endpoint = (typeof endpoints)[number];

export const commands = [
  'Update Order by Order Number',
  'Create Order',
  'Create Shipment',
  'Update Shipment by Tracking Number',
  'Create Category',
  'Update Category by Name',
  'Create Company',
  'Update Company by Name',
  'Create Customer',
  'Update Customer by Email',
  'Create Product',
  'Update Product by SKU',
  'Create Attribute',
  'Update Attribute by Code',
  'Create Inventory Source',
  'Update Inventory Source by Code',
  'Create Inventory Entry',
  'Update Inventory Entry by SKU',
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
          status: 'pending',
          currency: 'USD',
          total: 100,
          customer: {
            identifier: '',
            email: 'customer@example.com',
          },
        },
      },
    },
  },
  Shipment: {
    label: 'Tracking Number',
    field: 'tracking_number',
    historyIdentifierField: 'tracking_number',
    defaultCommand: 'Create Shipment',
    commandOptions: {
      'Create Shipment': {
        method: 'POST',
        template: {
          order_number: 'ORD-VERIFY-01',
          tracking_number: 'TRK-2026-001',
          carrier: 'DHL',
          status: 'shipped',
          items: [{ sku: 'HOOK-900', qty: 1 }],
        },
      },
      'Update Shipment by Tracking Number': {
        method: 'PUT',
        template: {
          tracking_number: '',
          carrier: 'DHL',
          status: 'shipped',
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
      },
      'Update Company by Name': {
        method: 'PUT',
        template: {
          name: 'Acme Corp',
          email: 'contact@acme.com',
          country: 'US',
          associates: [
            {
              email: 'jane@example.com',
              roles: ['admin', 'buyer'],
            },
          ],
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
          identifier: 'Secret123!',
          email: 'jane@example.com',
          first_name: 'Jane',
          last_name: 'Doe',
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
        template: {
          sku: 'SKU-001',
          name: 'Sample Product',
          price: 99.95,
          currency: 'USD',
        },
      },
      'Update Product by SKU': {
        method: 'PUT',
        template: { sku: 'SKU-001', name: 'Sample Product', price: 99.95 },
      },
    },
  },
  Attribute: {
    label: 'Attribute Code',
    field: 'code',
    historyIdentifierField: 'code',
    defaultCommand: 'Create Attribute',
    commandOptions: {
      'Create Attribute': {
        method: 'POST',
        template: { type: 'text', code: 'material', label: 'Material' },
      },
      'Update Attribute by Code': {
        method: 'PUT',
        template: { type: 'text', code: '', label: 'Material', options: [] },
      },
    },
  },
  'Inventory Source': {
    label: 'Source Code',
    field: 'code',
    historyIdentifierField: 'code',
    defaultCommand: 'Create Inventory Source',
    commandOptions: {
      'Create Inventory Source': {
        method: 'POST',
        template: {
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
      },
      'Update Inventory Source by Code': {
        method: 'PUT',
        template: {
          code: '',
          name: 'Default Warehouse',
          enabled: true,
        },
      },
    },
  },
  'Inventory Item': {
    label: 'Product SKU',
    field: 'sku',
    historyIdentifierField: 'sku',
    defaultCommand: 'Create Inventory Entry',
    commandOptions: {
      'Create Inventory Entry': {
        method: 'POST',
        template: {
          sku: 'j234-wx-2015',
          source_code: 'default-warehouse',
          quantity: 100,
        },
      },
      'Update Inventory Entry by SKU': {
        method: 'PUT',
        template: { sku: '', source_code: 'default-warehouse', quantity: 100 },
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
  'Create Shipment': 'status',
  'Update Shipment by Tracking Number': 'status',
  'Create Category': 'name',
  'Update Category by Name': 'name',
  'Create Company': 'name',
  'Update Company by Name': 'name',
  'Create Customer': 'email',
  'Update Customer by Email': 'email',
  'Create Product': 'sku',
  'Update Product by SKU': 'sku',
  'Create Attribute': 'code',
  'Update Attribute by Code': 'code',
  'Create Inventory Source': 'code',
  'Update Inventory Source by Code': 'code',
  'Create Inventory Entry': 'quantity',
  'Update Inventory Entry by SKU': 'quantity',
};

export type SimulationRequest = {
  method: RequestMethod;
  endpoint: Endpoint;
  command: Command;
  identifier: string;
  body: Record<string, unknown>;
  queryParams: Record<string, string>;
};
