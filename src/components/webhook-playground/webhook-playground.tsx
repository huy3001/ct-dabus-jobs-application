import { useState } from 'react';
import { useApplicationContext } from '@commercetools-frontend/application-shell-connectors';
import { actions, useAsyncDispatch } from '@commercetools-frontend/sdk';
import Card from '@commercetools-uikit/card';
import MultilineTextInput from '@commercetools-uikit/multiline-text-input';
import { ContentNotification } from '@commercetools-uikit/notifications';
import PrimaryButton from '@commercetools-uikit/primary-button';
import SecondaryButton from '@commercetools-uikit/secondary-button';
import SelectInput from '@commercetools-uikit/select-input';
import Spacings from '@commercetools-uikit/spacings';
import Stamp from '@commercetools-uikit/stamp';
import Text from '@commercetools-uikit/text';
import TextInput from '@commercetools-uikit/text-input';
import WebhookHistory, { historyKey, readHistory } from './webhook-history';
import type { HistoryEntry } from './webhook-history';

const statuses = [
  'processing',
  'shipped',
  'complete',
  'canceled',
  'closed',
  'holded',
  'pending',
  'returned',
];
const initialBody = JSON.stringify(
  { order_number: '', status: 'processing' },
  null,
  2
);

type JsonObject = Record<string, unknown>;
type Result = { status?: number; body: unknown; elapsed: number };
type SimulationResponse = {
  status: number;
  orderNumber: string | null;
  outcome: string;
  message: string;
  updatedOrder: unknown;
};

const parseBody = (body: string): JsonObject | null => {
  try {
    const value: unknown = JSON.parse(body);
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as JsonObject)
      : null;
  } catch {
    return null;
  }
};

const Playground = ({ projectKey }: { projectKey?: string }) => {
  const serviceUrl = useApplicationContext<
    string | undefined,
    { dabusServiceUrl?: string }
  >((context) => context.environment.dabusServiceUrl);
  const dispatch = useAsyncDispatch<
    ReturnType<typeof actions.forwardTo.post>,
    SimulationResponse
  >();
  const [body, setBody] = useState(initialBody);
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState<string>();
  const [copyError, setCopyError] = useState<string>();
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState(() => readHistory(projectKey));
  const payload = parseBody(body);
  const orderNumber =
    typeof payload?.order_number === 'string' ? payload.order_number : '';
  const status = typeof payload?.status === 'string' ? payload.status : '';
  const tracking =
    typeof payload?.tracking_number === 'string' ? payload.tracking_number : '';

  const updateBody = (key: string, value: string) => {
    if (!payload) return;
    const next = { ...payload, [key]: value };
    if (key === 'tracking_number' && !value) delete next.tracking_number;
    setBody(JSON.stringify(next, null, 2));
    setError(undefined);
  };

  const addHistory = (httpStatus: number, response: unknown) => {
    const data =
      typeof response === 'object' && response !== null
        ? (response as Record<string, unknown>)
        : {};
    const order =
      typeof data.updatedOrder === 'object' && data.updatedOrder !== null
        ? (data.updatedOrder as Record<string, unknown>)
        : {};
    const updatedAt =
      typeof order.lastModifiedAt === 'string' &&
      !Number.isNaN(Date.parse(order.lastModifiedAt))
        ? order.lastModifiedAt
        : new Date().toISOString();
    let id: string;
    try {
      id = crypto.randomUUID();
    } catch {
      setHistory({
        ...history,
        error: 'Could not create a webhook history entry.',
      });
      return;
    }
    const entry: HistoryEntry = {
      id,
      orderNumber,
      orderId: typeof order.id === 'string' ? order.id : null,
      changedStatus: status,
      httpStatus,
      updatedAt,
      outcome: typeof data.outcome === 'string' ? data.outcome : null,
    };
    const entries = [entry, ...history.entries].slice(0, 200);
    if (!projectKey || history.error) {
      setHistory({ entries, error: history.error });
      return;
    }
    try {
      localStorage.setItem(historyKey(projectKey), JSON.stringify(entries));
      setHistory({ entries });
    } catch {
      setHistory({
        entries,
        error: 'Could not save webhook history to browser storage.',
      });
    }
  };

  const clearHistory = () => {
    if (!projectKey) {
      setHistory({
        entries: [],
        error: 'Project unavailable; history is not saved.',
      });
      return;
    }
    try {
      localStorage.removeItem(historyKey(projectKey));
      setHistory({ entries: [] });
    } catch {
      setHistory({
        entries: history.entries,
        error: 'Could not clear webhook history from browser storage.',
      });
    }
  };

  const send = async () => {
    if (
      !payload ||
      !orderNumber.trim() ||
      !statuses.includes(status) ||
      (payload.tracking_number !== undefined &&
        typeof payload.tracking_number !== 'string')
    ) {
      setError(
        'Enter a JSON object with an order number, a valid status, and an optional text tracking number.'
      );
      return;
    }
    if (!serviceUrl) {
      setError('Dabus service URL is not configured.');
      return;
    }
    setError(undefined);
    setResult(undefined);
    setCopyError(undefined);
    setSending(true);
    const started = performance.now();
    try {
      const response = await dispatch(
        actions.forwardTo.post({
          uri: `${serviceUrl.replace(/\/$/, '')}/api/dabus/simulate-webhook`,
          payload,
          includeUserPermissions: true,
        })
      );
      setResult({
        status: response.status,
        body: response,
        elapsed: Math.round(performance.now() - started),
      });
      addHistory(response.status, response);
    } catch (reason) {
      const details =
        typeof reason === 'object' && reason !== null
          ? (reason as {
              statusCode?: unknown;
              body?: unknown;
              message?: unknown;
            })
          : undefined;
      const message =
        typeof details?.message === 'string' ? details.message : String(reason);
      setResult({
        status:
          typeof details?.statusCode === 'number' && details.statusCode > 0
            ? details.statusCode
            : undefined,
        body: details?.body ?? { message },
        elapsed: Math.round(performance.now() - started),
      });
      if (typeof details?.statusCode === 'number' && details.statusCode > 0) {
        addHistory(details.statusCode, details.body);
      }
    } finally {
      setSending(false);
    }
  };

  const copy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(result.body, null, 2));
      setCopyError(undefined);
    } catch {
      setCopyError('Could not copy the response to the clipboard.');
    }
  };

  return (
    <Spacings.Stack scale="l">
      <Text.Headline as="h2">Webhook Playground</Text.Headline>
      <Text.Body>
        This sends a real order update. Tracking numbers are currently not
        applied; statuses without a mapped order state do not update the order.
      </Text.Body>
      <Spacings.Inline scale="s" alignItems="center">
        <Stamp label="POST" tone="information" />
        <code>/webhooks/dabus</code>
      </Spacings.Inline>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 360px), 1fr))',
          gap: 24,
        }}
      >
        <Spacings.Stack scale="m">
          <Text.Subheadline as="h4">Request</Text.Subheadline>
          <label htmlFor="webhook-order">Order Number (required)</label>
          <TextInput
            id="webhook-order"
            value={orderNumber}
            isDisabled={!payload || sending}
            onChange={(event) => updateBody('order_number', event.target.value)}
          />
          <label htmlFor="webhook-status">Dabus Status</label>
          <SelectInput
            id="webhook-status"
            value={status}
            isDisabled={!payload || sending}
            options={statuses.map((value) => ({ value, label: value }))}
            onChange={(event) => {
              if (typeof event.target.value === 'string')
                updateBody('status', event.target.value);
            }}
          />
          <label htmlFor="webhook-tracking">Tracking Number (optional)</label>
          <TextInput
            id="webhook-tracking"
            value={tracking}
            isDisabled={!payload || sending}
            onChange={(event) =>
              updateBody('tracking_number', event.target.value)
            }
          />
          <label htmlFor="webhook-body">Body</label>
          <MultilineTextInput
            id="webhook-body"
            value={body}
            isDisabled={sending}
            hasError={!payload}
            defaultExpandMultilineText
            onChange={(event) => {
              setBody(event.target.value);
              setError(undefined);
            }}
          />
          <Spacings.Inline scale="s">
            <SecondaryButton
              label="Beautify"
              isDisabled={sending}
              onClick={() => {
                if (!payload) {
                  setError('Body must be a valid JSON object.');
                  return;
                }
                setBody(JSON.stringify(payload, null, 2));
                setError(undefined);
              }}
            />
            <SecondaryButton
              label="Reset"
              isDisabled={sending}
              onClick={() => {
                setBody(initialBody);
                setResult(undefined);
                setError(undefined);
                setCopyError(undefined);
              }}
            />
            <PrimaryButton
              label={sending ? 'Sending...' : 'Send'}
              isDisabled={sending}
              onClick={() => void send()}
            />
          </Spacings.Inline>
          {error ? (
            <ContentNotification type="error">{error}</ContentNotification>
          ) : null}
          <WebhookHistory
            entries={history.entries}
            projectKey={projectKey}
            storageError={history.error}
            onClear={clearHistory}
          />
        </Spacings.Stack>
        <Spacings.Stack scale="m">
          <Text.Subheadline as="h4">Response</Text.Subheadline>
          {!result ? (
            <Text.Body>
              Click Send to trigger a webhook and view the response
            </Text.Body>
          ) : (
            <>
              <Spacings.Inline scale="s" alignItems="center">
                <Stamp
                  label={
                    result.status === undefined
                      ? 'Network error'
                      : String(result.status)
                  }
                  tone={
                    result.status !== undefined && result.status < 400
                      ? 'positive'
                      : 'critical'
                  }
                />
                <Text.Detail>{result.elapsed} ms</Text.Detail>
                <SecondaryButton label="Copy" onClick={() => void copy()} />
              </Spacings.Inline>
              {copyError ? (
                <ContentNotification type="error">
                  {copyError}
                </ContentNotification>
              ) : null}
              <Card>
                <pre
                  style={{
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {JSON.stringify(result.body, null, 2)}
                </pre>
              </Card>
            </>
          )}
        </Spacings.Stack>
      </div>
    </Spacings.Stack>
  );
};

const WebhookPlayground = () => {
  const projectKey = useApplicationContext((context) => context.project?.key);
  return <Playground key={projectKey} projectKey={projectKey} />;
};

export default WebhookPlayground;
