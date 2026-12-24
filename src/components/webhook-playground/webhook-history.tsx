import { useState } from 'react';
import { useApplicationContext } from '@commercetools-frontend/application-shell-connectors';
import DataTable from '@commercetools-uikit/data-table';
import Link from '@commercetools-uikit/link';
import { ContentNotification } from '@commercetools-uikit/notifications';
import { PageNavigator } from '@commercetools-uikit/pagination';
import SecondaryButton from '@commercetools-uikit/secondary-button';
import SelectInput from '@commercetools-uikit/select-input';
import Spacings from '@commercetools-uikit/spacings';
import Stamp from '@commercetools-uikit/stamp';
import Text from '@commercetools-uikit/text';
import { commands, endpointConfig, endpoints } from './simulation';
import type { Command, Endpoint } from './simulation';

export type HistoryEntry = {
  id: string;
  endpoint: Endpoint;
  command: Command;
  identifier: string;
  changedValue: string;
  httpStatus: number | null;
  updatedAt: string;
  ctResourceId: string | null;
};

export const historyKey = (projectKey: string) =>
  `dabus_webhook_history_${projectKey}`;

const parseEntry = (value: unknown): HistoryEntry | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return null;
  const entry = value as Record<string, unknown>;
  const legacy = typeof entry.orderNumber === 'string';
  const endpoint = legacy ? 'Order' : entry.endpoint;
  const command = legacy
    ? 'Update Order by Order Number'
    : entry.command === 'Status' && endpoint === 'Order'
    ? 'Update Order by Order Number'
    : entry.command === 'Name' && endpoint === 'Category'
    ? 'Update Category by Name'
    : entry.command === 'Name' && endpoint === 'Company'
    ? 'Update Company by Name'
    : entry.command === 'Email' && endpoint === 'Customer'
    ? 'Update Customer by Email'
    : entry.command === 'SKU' && endpoint === 'Product'
    ? 'Update Product by SKU'
    : entry.command;
  const identifier = legacy ? entry.orderNumber : entry.identifier;
  const changedValue = legacy ? entry.changedStatus : entry.changedValue;
  const ctResourceId = legacy ? entry.orderId : entry.ctResourceId;
  if (
    typeof entry.id !== 'string' ||
    typeof endpoint !== 'string' ||
    !endpoints.some((item) => item === endpoint) ||
    typeof command !== 'string' ||
    !commands.some((item) => item === command) ||
    typeof identifier !== 'string' ||
    typeof changedValue !== 'string' ||
    (typeof ctResourceId !== 'string' && ctResourceId !== null) ||
    (typeof entry.httpStatus !== 'number' && entry.httpStatus !== null) ||
    typeof entry.updatedAt !== 'string' ||
    Number.isNaN(Date.parse(entry.updatedAt))
  )
    return null;
  return {
    id: entry.id,
    endpoint: endpoint as Endpoint,
    command: command as Command,
    identifier,
    changedValue,
    ctResourceId,
    httpStatus: entry.httpStatus,
    updatedAt: entry.updatedAt,
  };
};

export const readHistory = (
  projectKey?: string
): { entries: HistoryEntry[]; error?: string } => {
  if (!projectKey)
    return { entries: [], error: 'Project unavailable; history is not saved.' };
  try {
    const stored = localStorage.getItem(historyKey(projectKey));
    if (!stored) return { entries: [] };
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) throw new Error('Invalid history');
    const entries = parsed.map(parseEntry);
    if (entries.some((entry) => entry === null))
      throw new Error('Invalid history');
    return {
      entries: entries
        .filter((entry): entry is HistoryEntry => entry !== null)
        .slice(0, 200),
    };
  } catch {
    return {
      entries: [],
      error: 'Could not read webhook history from browser storage.',
    };
  }
};

const History = ({ projectKey }: { projectKey?: string }) => {
  const [history, setHistory] = useState(() => readHistory(projectKey));
  const [filter, setFilter] = useState<Endpoint | 'All'>('All');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const entries = history.entries.filter(
    (entry) => filter === 'All' || entry.endpoint === filter
  );
  const currentPage = Math.min(
    page,
    Math.max(1, Math.ceil(entries.length / perPage))
  );
  const columns = [
    { key: 'endpoint', label: 'Endpoint' },
    {
      key: 'identifier',
      label: filter === 'All' ? 'Identifier' : endpointConfig[filter].label,
    },
    { key: 'changedValue', label: 'Command' },
    { key: 'updatedAt', label: 'Updated At' },
    { key: 'status', label: 'Status' },
    { key: 'action', label: 'Action' },
  ];
  const clear = () => {
    if (!projectKey) {
      setHistory({
        ...history,
        error: 'Project unavailable; history is not saved.',
      });
      return;
    }
    try {
      localStorage.removeItem(historyKey(projectKey));
      setHistory({ entries: [] });
      setPage(1);
    } catch {
      setHistory({
        ...history,
        error: 'Could not clear webhook history from browser storage.',
      });
    }
  };

  return (
    <Spacings.Stack scale="m">
      <Text.Headline as="h2">Webhook History</Text.Headline>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <Spacings.Inline scale="s" alignItems="center">
          <label
            htmlFor="history-endpoint"
            style={{ fontSize: '14px', whiteSpace: 'nowrap' }}
          >
            Endpoint Filter
          </label>
          <SelectInput
            id="history-endpoint"
            value={filter}
            options={['All', ...endpoints].map((value) => ({
              value,
              label: value,
            }))}
            onChange={(event) => {
              const value = event.target.value;
              if (
                value === 'All' ||
                endpoints.some((endpoint) => endpoint === value)
              ) {
                setFilter(value as Endpoint | 'All');
                setPage(1);
              }
            }}
          />
        </Spacings.Inline>
        <SecondaryButton label="Clear history" onClick={clear} />
      </div>
      {history.error ? (
        <ContentNotification type="error">{history.error}</ContentNotification>
      ) : null}
      {!entries.length ? (
        <Text.Body>No webhook requests triggered yet.</Text.Body>
      ) : (
        <>
          <div style={{ overflowX: 'auto' }}>
            <DataTable<HistoryEntry>
              columns={columns}
              rows={entries.slice(
                (currentPage - 1) * perPage,
                currentPage * perPage
              )}
              verticalCellAlignment="center"
              itemRenderer={(entry, column) => {
                switch (column.key) {
                  case 'endpoint':
                    return <Stamp label={entry.endpoint} tone="information" />;
                  case 'identifier':
                    return <code>{entry.identifier}</code>;
                  case 'changedValue':
                    return `${entry.command}: ${entry.changedValue}`;
                  case 'updatedAt':
                    return new Intl.DateTimeFormat(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(entry.updatedAt));
                  case 'status':
                    return (
                      <Stamp
                        isCondensed
                        label={
                          entry.httpStatus === 200
                            ? 'SUCCESS'
                            : entry.httpStatus === null ||
                              entry.httpStatus >= 400
                            ? 'FAILED'
                            : 'INFO'
                        }
                        tone={
                          entry.httpStatus === 200
                            ? 'positive'
                            : entry.httpStatus === null ||
                              entry.httpStatus >= 400
                            ? 'critical'
                            : 'information'
                        }
                      />
                    );
                  case 'action': {
                    if (!projectKey) return '—';
                    const base = `/${encodeURIComponent(projectKey)}`;
                    if (entry.endpoint === 'Shipment' && entry.ctResourceId)
                      return (
                        <Link
                          to={`${base}/orders/${encodeURIComponent(
                            entry.ctResourceId
                          )}/general`}
                        >
                          View order deliveries
                        </Link>
                      );
                    if (entry.endpoint === 'Attribute')
                      return (
                        <Link to={`${base}/settings/product-types`}>
                          View product types
                        </Link>
                      );
                    if (entry.endpoint === 'Inventory Source')
                      return (
                        <Link to={`${base}/settings/project/channels`}>
                          View channels
                        </Link>
                      );
                    if (entry.endpoint === 'Inventory Item')
                      return <Link to={`${base}/products`}>View products</Link>;
                    if (
                      entry.ctResourceId &&
                      entry.command === `Create ${entry.endpoint}` &&
                      (entry.endpoint === 'Company' ||
                        entry.endpoint === 'Customer' ||
                        entry.endpoint === 'Product')
                    ) {
                      const resource =
                        entry.endpoint === 'Company'
                          ? 'b2b-extension/business-units'
                          : entry.endpoint === 'Customer'
                          ? 'customers'
                          : 'products';
                      return (
                        <Link
                          to={`${base}/${resource}/${encodeURIComponent(
                            entry.ctResourceId
                          )}/general`}
                        >
                          View{' '}
                          {entry.endpoint === 'Company'
                            ? 'business unit'
                            : entry.endpoint.toLowerCase()}
                        </Link>
                      );
                    }
                    const resource =
                      entry.endpoint === 'Order'
                        ? 'orders'
                        : entry.endpoint === 'Category'
                        ? 'categories'
                        : entry.endpoint === 'Product'
                        ? 'products'
                        : 'customers';
                    const suffix =
                      (entry.endpoint === 'Order' ||
                        (entry.endpoint === 'Category' &&
                          entry.command === 'Create Category')) &&
                      entry.ctResourceId
                        ? `/${encodeURIComponent(entry.ctResourceId)}`
                        : '';
                    return (
                      <Link to={`${base}/${resource}${suffix}`}>
                        {entry.endpoint === 'Order' && entry.ctResourceId
                          ? 'View order'
                          : entry.endpoint === 'Category' &&
                            entry.command === 'Create Category' &&
                            entry.ctResourceId
                          ? 'View category'
                          : `View ${resource}`}
                      </Link>
                    );
                  }
                  default:
                    return null;
                }
              }}
            />
          </div>
          <Spacings.Inline
            scale="m"
            alignItems="center"
            justifyContent="space-between"
          >
            <Spacings.Inline scale="s" alignItems="center">
              <label
                htmlFor="history-per-page"
                style={{ fontSize: '14px', whiteSpace: 'nowrap' }}
              >
                Items per page
              </label>
              <SelectInput
                id="history-per-page"
                value={String(perPage)}
                options={[10, 20, 30].map((value) => ({
                  value: String(value),
                  label: String(value),
                }))}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if ([10, 20, 30].includes(value)) {
                    setPerPage(value);
                    setPage(1);
                  }
                }}
              />
            </Spacings.Inline>
            <PageNavigator
              page={currentPage}
              totalPages={Math.ceil(entries.length / perPage)}
              onPageChange={setPage}
            />
          </Spacings.Inline>
        </>
      )}
    </Spacings.Stack>
  );
};

const WebhookHistory = () => {
  const projectKey = useApplicationContext((context) => context.project?.key);
  return <History key={projectKey} projectKey={projectKey} />;
};

export default WebhookHistory;
