import { useEffect, useState } from 'react';
import DataTable from '@commercetools-uikit/data-table';
import Link from '@commercetools-uikit/link';
import { ContentNotification } from '@commercetools-uikit/notifications';
import { PageNavigator } from '@commercetools-uikit/pagination';
import SecondaryButton from '@commercetools-uikit/secondary-button';
import SelectInput from '@commercetools-uikit/select-input';
import Spacings from '@commercetools-uikit/spacings';
import Stamp from '@commercetools-uikit/stamp';
import Text from '@commercetools-uikit/text';

export type HistoryEntry = {
  id: string;
  orderNumber: string;
  orderId: string | null;
  changedStatus: string;
  httpStatus: number;
  updatedAt: string;
  outcome: string | null;
};

const columns = [
  { key: 'orderNumber', label: 'Order Number' },
  { key: 'changedStatus', label: 'Changed Status' },
  { key: 'updatedAt', label: 'Updated At' },
  { key: 'action', label: 'Action' },
];

export const historyKey = (projectKey: string) =>
  `dabus_webhook_history_${projectKey}`;

const isEntry = (value: unknown): value is HistoryEntry => {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === 'string' &&
    typeof entry.orderNumber === 'string' &&
    (typeof entry.orderId === 'string' || entry.orderId === null) &&
    typeof entry.changedStatus === 'string' &&
    typeof entry.httpStatus === 'number' &&
    typeof entry.updatedAt === 'string' &&
    !Number.isNaN(Date.parse(entry.updatedAt)) &&
    (typeof entry.outcome === 'string' || entry.outcome === null)
  );
};

export const readHistory = (
  projectKey: string | undefined
): { entries: HistoryEntry[]; error?: string } => {
  if (!projectKey)
    return { entries: [], error: 'Project unavailable; history is not saved.' };
  try {
    const stored = localStorage.getItem(historyKey(projectKey));
    if (!stored) return { entries: [] };
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed) || !parsed.every(isEntry))
      throw new Error('Invalid history');
    return { entries: parsed.slice(0, 200) };
  } catch {
    return {
      entries: [],
      error: 'Could not read webhook history from browser storage.',
    };
  }
};

type Props = {
  entries: HistoryEntry[];
  projectKey: string | undefined;
  storageError?: string;
  onClear: () => void;
};

const WebhookHistory = ({
  entries,
  projectKey,
  storageError,
  onClear,
}: Props) => {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  useEffect(() => setPage(1), [entries]);
  const currentPage = Math.min(
    page,
    Math.max(1, Math.ceil(entries.length / perPage))
  );

  return (
    <Spacings.Stack scale="m">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <Text.Subheadline as="h4">Webhook History</Text.Subheadline>
        <SecondaryButton
          label="Clear history"
          onClick={() => {
            onClear();
            setPage(1);
          }}
        />
      </div>
      {storageError ? (
        <ContentNotification type="error">{storageError}</ContentNotification>
      ) : null}
      {entries.length === 0 ? (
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
                  case 'orderNumber':
                    return <code>{entry.orderNumber}</code>;
                  case 'changedStatus':
                    return (
                      <Stamp
                        label={entry.changedStatus}
                        tone={
                          entry.httpStatus === 200
                            ? 'positive'
                            : entry.httpStatus >= 400
                            ? 'critical'
                            : 'information'
                        }
                      />
                    );
                  case 'updatedAt':
                    return new Intl.DateTimeFormat(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(entry.updatedAt));
                  case 'action':
                    return entry.orderId && projectKey ? (
                      <Link
                        to={`/${encodeURIComponent(
                          projectKey
                        )}/orders/${encodeURIComponent(entry.orderId)}`}
                      >
                        View order
                      </Link>
                    ) : (
                      '—'
                    );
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
                style={{
                  whiteSpace: 'nowrap',
                }}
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

export default WebhookHistory;
