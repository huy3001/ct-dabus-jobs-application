import { useState } from 'react';
import { ClassNames } from '@emotion/react';
import { useApplicationContext } from '@commercetools-frontend/application-shell-connectors';
import { actions, useAsyncDispatch } from '@commercetools-frontend/sdk';
import Card from '@commercetools-uikit/card';
import {
  CopyIcon,
  DownloadIcon,
  PlusThinIcon,
  RevertIcon,
} from '@commercetools-uikit/icons';
import MultilineTextInput from '@commercetools-uikit/multiline-text-input';
import { ContentNotification } from '@commercetools-uikit/notifications';
import PrimaryButton from '@commercetools-uikit/primary-button';
import SecondaryButton from '@commercetools-uikit/secondary-button';
import SelectInput from '@commercetools-uikit/select-input';
import Spacings from '@commercetools-uikit/spacings';
import Stamp from '@commercetools-uikit/stamp';
import Text from '@commercetools-uikit/text';
import TextInput from '@commercetools-uikit/text-input';
import {
  commandValueField,
  commandsForEndpoint,
  endpointConfig,
  endpoints,
  getCommandConfiguration,
  isCommandForEndpoint,
} from './simulation';
import type {
  Command,
  Endpoint,
  RequestMethod,
  SimulationRequest,
} from './simulation';
import { historyKey, readHistory } from './webhook-history';
import type { HistoryEntry } from './webhook-history';

type JsonObject = Record<string, unknown>;
type Result = { status?: number; body: unknown; elapsed: number };
type SimulationResponse = {
  status: number;
  updatedEntity?: unknown;
  response?: unknown;
  message?: string;
};
type QueryRow = { key: string; value: string };

const parseBody = (text: string): JsonObject | null => {
  try {
    const value: unknown = JSON.parse(text);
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
  const [endpoint, setEndpoint] = useState<Endpoint>('Order');
  const [command, setCommand] = useState<Command>(
    endpointConfig.Order.defaultCommand
  );
  const [identifier, setIdentifier] = useState('');
  const [body, setBody] = useState(
    JSON.stringify(
      getCommandConfiguration('Order', endpointConfig.Order.defaultCommand)
        .template,
      null,
      2
    )
  );
  const [queryRows, setQueryRows] = useState<QueryRow[]>([]);
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const payload = parseBody(body);
  const config = endpointConfig[endpoint];
  const commandConfiguration = getCommandConfiguration(endpoint, command);
  const method = commandConfiguration.method;
  const isCreate = method === 'POST';
  const requestMethod: RequestMethod[] = ['PUT', 'POST'];
  const path = endpoint.toLowerCase().replace(/ /g, '-');
  const sourceCode =
    typeof payload?.source_code === 'string' ? payload.source_code : '';
  const sourcePath = sourceCode
    ? encodeURIComponent(sourceCode)
    : '{{source_code}}';
  const basePath =
    endpoint === 'Inventory Item'
      ? `/inventory-source/${sourcePath}/item`
      : `/${path}`;
  const preview = isCreate
    ? basePath
    : `${basePath}/${
        identifier
          ? encodeURIComponent(identifier)
          : `{{${
              endpoint === 'Inventory Source' ? 'source_code' : config.field
            }}}`
      }`;
  const identifierField =
    isCreate && endpoint === 'Company'
      ? 'identifier'
      : config.historyIdentifierField;
  const identifierFromBody =
    typeof payload?.[identifierField] === 'string'
      ? String(payload[identifierField]).trim()
      : '';
  const requiredBodyFields: Record<Endpoint, string[]> = {
    Order: isCreate ? ['order_number'] : ['status'],
    Shipment: isCreate
      ? ['order_number', 'tracking_number', 'carrier', 'status']
      : ['tracking_number'],
    Category: isCreate ? ['code'] : ['code'],
    Company: isCreate ? ['identifier', 'name', 'email'] : ['name'],
    Customer: isCreate
      ? ['identifier', 'email', 'first_name', 'last_name']
      : ['email', 'first_name', 'last_name'],
    Product: isCreate ? ['sku'] : ['sku', 'name'],
    Attribute: ['code', 'type'],
    'Inventory Source': ['code'],
    'Inventory Item': ['sku', 'source_code'],
  };
  const requiredBodyValid =
    !!payload &&
    requiredBodyFields[endpoint].every(
      (field) =>
        typeof payload[field] === 'string' && String(payload[field]).trim()
    ) &&
    (endpoint !== 'Product' ||
      (isCreate && payload?.price === undefined) ||
      (typeof payload?.price === 'number' && Number.isFinite(payload.price)));
  const queryValid =
    queryRows.every((row) => row.key.trim()) &&
    new Set(queryRows.map((row) => row.key.trim())).size === queryRows.length;
  const valid =
    (isCreate || !!identifier.trim()) &&
    requiredBodyValid &&
    queryValid &&
    ((endpoint !== 'Order' && !isCreate) || queryRows.length === 0);

  const changeEndpoint = (value: string) => {
    if (!endpoints.some((item) => item === value)) return;
    const next = value as Endpoint;
    const defaultCommand = endpointConfig[next].defaultCommand;
    setEndpoint(next);
    setCommand(defaultCommand);
    setIdentifier('');
    setBody(
      JSON.stringify(
        getCommandConfiguration(next, defaultCommand).template,
        null,
        2
      )
    );
    setQueryRows([]);
    setResult(undefined);
    setError(undefined);
  };
  const changeIdentifier = (value: string) => {
    setIdentifier(value);
    if (payload && (!isCreate || endpoint === 'Inventory Item'))
      setBody(JSON.stringify({ ...payload, [config.field]: value }, null, 2));
  };
  const changeCommand = (next: Command) => {
    if (!isCommandForEndpoint(endpoint, next)) return;
    setCommand(next);
    setIdentifier('');
    setBody(
      JSON.stringify(getCommandConfiguration(endpoint, next).template, null, 2)
    );
    setResult(undefined);
    setError(undefined);
  };
  const changeMethod = (next: RequestMethod) => {
    const nextCommand = commandsForEndpoint(endpoint).find(
      (option) => getCommandConfiguration(endpoint, option).method === next
    );
    if (nextCommand) changeCommand(nextCommand);
  };
  const saveHistory = (
    status: number | null,
    response: unknown,
    request: SimulationRequest
  ) => {
    const history = readHistory(projectKey);
    if (!projectKey || history.error) {
      setError(history.error);
      return;
    }
    const data =
      typeof response === 'object' && response !== null
        ? (response as JsonObject)
        : {};
    const entity =
      typeof data.updatedEntity === 'object' && data.updatedEntity !== null
        ? (data.updatedEntity as JsonObject)
        : {};
    const field = commandValueField[request.command];
    const changedValue = request.body[field];
    try {
      const entry: HistoryEntry = {
        id: crypto.randomUUID(),
        endpoint: request.endpoint,
        command: request.command,
        identifier:
          typeof data.identifier === 'string'
            ? data.identifier
            : request.identifier,
        changedValue:
          changedValue === undefined || changedValue === null
            ? '—'
            : String(changedValue),
        httpStatus: status,
        updatedAt:
          typeof entity.lastModifiedAt === 'string' &&
          !Number.isNaN(Date.parse(entity.lastModifiedAt))
            ? entity.lastModifiedAt
            : new Date().toISOString(),
        ctResourceId:
          status !== null &&
          status >= 200 &&
          status < 300 &&
          (request.endpoint === 'Order' ||
            request.endpoint === 'Shipment' ||
            request.method === 'POST') &&
          typeof entity.id === 'string'
            ? entity.id
            : null,
      };
      localStorage.setItem(
        historyKey(projectKey),
        JSON.stringify([entry, ...history.entries].slice(0, 200))
      );
    } catch {
      setError('Could not save webhook history to browser storage.');
    }
  };
  const send = async () => {
    if (!valid || !payload || sending) return;
    if (!serviceUrl) {
      setError('Dabus service URL is not configured.');
      return;
    }
    const request: SimulationRequest = {
      method,
      endpoint,
      command,
      identifier: isCreate ? identifierFromBody : identifier.trim(),
      body: payload,
      queryParams: Object.fromEntries(
        queryRows.map((row) => [row.key.trim(), row.value])
      ),
    };
    setError(undefined);
    setResult(undefined);
    setSending(true);
    const started = performance.now();
    try {
      const response = await dispatch(
        actions.forwardTo.post({
          uri: `${serviceUrl.replace(/\/$/, '')}/api/dabus/simulate-webhook`,
          payload: request,
          includeUserPermissions: true,
        })
      );
      setResult({
        status: response.status,
        body: response,
        elapsed: Math.round(performance.now() - started),
      });
      saveHistory(response.status, response, request);
    } catch (reason) {
      const details =
        typeof reason === 'object' && reason !== null
          ? (reason as {
              statusCode?: unknown;
              status?: unknown;
              body?: unknown;
              message?: unknown;
            })
          : undefined;
      const bodyDetails =
        typeof details?.body === 'object' && details.body !== null
          ? (details.body as JsonObject)
          : undefined;
      const status =
        typeof details?.statusCode === 'number' && details.statusCode > 0
          ? details.statusCode
          : typeof details?.status === 'number' && details.status > 0
          ? details.status
          : typeof bodyDetails?.status === 'number' && bodyDetails.status > 0
          ? bodyDetails.status
          : typeof bodyDetails?.statusCode === 'number' &&
            bodyDetails.statusCode > 0
          ? bodyDetails.statusCode
          : undefined;
      const response = details?.body ?? {
        message:
          typeof details?.message === 'string'
            ? details.message
            : String(reason),
      };
      setResult({
        status,
        body: response,
        elapsed: Math.round(performance.now() - started),
      });
      saveHistory(status ?? null, response, request);
    } finally {
      setSending(false);
    }
  };
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      setError('Could not copy to the clipboard.');
    }
  };
  const download = () => {
    if (!result) return;
    try {
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(result.body, null, 2)], {
          type: 'application/json',
        })
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = 'webhook-response.json';
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Could not download the response.');
    }
  };
  return (
    <Spacings.Stack scale="l">
      <Text.Headline as="h2">Webhook Playground</Text.Headline>
      <Text.Body>
        These requests make real changes: creation writes to commercetools;
        updates write to Dabus, except Order updates, which write to
        commercetools.
      </Text.Body>
      <Text.Detail>
        Only pending, processing, complete and canceled map to order states.
        Other order statuses leave the order unchanged.
      </Text.Detail>
      <Card insetScale="s">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <Spacings.Inline scale="s" alignItems="center">
            <Stamp label={method} tone="positive" />
            <code>{preview}</code>
          </Spacings.Inline>
          <SecondaryButton
            label="Copy URL"
            iconLeft={<CopyIcon />}
            onClick={() => void copy(preview)}
          />
        </div>
      </Card>
      {error ? (
        <ContentNotification type="error">{error}</ContentNotification>
      ) : null}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 360px), 1fr))',
          gap: 24,
        }}
      >
        <Spacings.Stack scale="m">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid #e5e7eb',
              paddingBottom: '8px',
            }}
          >
            <Text.Subheadline as="h4">Request</Text.Subheadline>
            <PrimaryButton
              label={sending ? 'Sending...' : 'Send'}
              isDisabled={!valid || sending}
              onClick={() => void send()}
            />
          </div>
          <Text.Body>Request method</Text.Body>
          <div style={{ display: 'flex', gap: 8 }} aria-label="Request method">
            {requestMethod.map((value) =>
              value === method ? (
                <PrimaryButton key={value} label={value} aria-pressed="true" />
              ) : (
                <SecondaryButton
                  key={value}
                  label={value}
                  isDisabled={sending}
                  onClick={() => changeMethod(value)}
                />
              )
            )}
          </div>
          <label htmlFor="endpoint">Endpoint</label>
          <SelectInput
            id="endpoint"
            value={endpoint}
            isDisabled={sending}
            options={endpoints.map((value) => ({ value, label: value }))}
            onChange={(event) => {
              if (typeof event.target.value === 'string')
                changeEndpoint(event.target.value);
            }}
          />
          <label htmlFor="command">Command</label>
          <SelectInput
            id="command"
            value={command}
            isDisabled={sending}
            options={commandsForEndpoint(endpoint).map((value) => ({
              value,
              label:
                value === config.defaultCommand
                  ? `${value} (recommended)`
                  : value,
            }))}
            onChange={(event) => {
              const value = event.target.value;
              if (
                typeof value === 'string' &&
                isCommandForEndpoint(endpoint, value)
              )
                changeCommand(value);
            }}
          />
          {endpoint === 'Inventory Item' ? (
            <>
              <label htmlFor="source-code">Source Code (required)</label>
              <TextInput
                id="source-code"
                value={sourceCode}
                isDisabled={sending || !payload}
                onChange={(event) => {
                  if (payload)
                    setBody(
                      JSON.stringify(
                        { ...payload, source_code: event.target.value },
                        null,
                        2
                      )
                    );
                }}
              />
            </>
          ) : null}
          {!isCreate || endpoint === 'Inventory Item' ? (
            <>
              <label htmlFor="identifier">{config.label} (required)</label>
              <TextInput
                id="identifier"
                value={
                  isCreate &&
                  endpoint === 'Inventory Item' &&
                  typeof payload?.sku === 'string'
                    ? payload.sku
                    : identifier
                }
                isDisabled={sending || !payload}
                onChange={(event) => changeIdentifier(event.target.value)}
              />
            </>
          ) : null}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <label htmlFor="webhook-body">Body</label>
            <Spacings.Inline scale="s">
              <SecondaryButton
                label="Beautify"
                isDisabled={!payload || sending}
                onClick={() => {
                  if (payload) setBody(JSON.stringify(payload, null, 2));
                }}
              />
              <SecondaryButton
                label="Reset body"
                isDisabled={sending}
                onClick={() =>
                  setBody(
                    JSON.stringify(
                      {
                        ...commandConfiguration.template,
                        ...(!isCreate && {
                          [config.field]: identifier,
                        }),
                      },
                      null,
                      2
                    )
                  )
                }
              />
            </Spacings.Inline>
          </div>
          <ClassNames>
            {({ css }) => (
              <div
                className={css({ '& textarea': { fontFamily: 'monospace' } })}
              >
                <MultilineTextInput
                  id="webhook-body"
                  value={body}
                  isDisabled={sending}
                  hasError={!payload}
                  defaultExpandMultilineText
                  onChange={(event) => setBody(event.target.value)}
                />
              </div>
            )}
          </ClassNames>
          <details>
            <summary style={{ cursor: 'pointer', marginBottom: '16px' }}>
              Query Parameter Values (optional)
            </summary>
            <Spacings.Stack scale="m">
              {queryRows.map((row, index) => (
                <Spacings.Inline scale="s" alignItems="center" key={index}>
                  <label htmlFor={`query-key-${index}`}>Key</label>
                  <TextInput
                    id={`query-key-${index}`}
                    value={row.key}
                    isDisabled={sending}
                    onChange={(event) =>
                      setQueryRows(
                        queryRows.map((item, i) =>
                          i === index
                            ? { ...item, key: event.target.value }
                            : item
                        )
                      )
                    }
                  />
                  <label htmlFor={`query-value-${index}`}>Value</label>
                  <TextInput
                    id={`query-value-${index}`}
                    value={row.value}
                    isDisabled={sending}
                    onChange={(event) =>
                      setQueryRows(
                        queryRows.map((item, i) =>
                          i === index
                            ? { ...item, value: event.target.value }
                            : item
                        )
                      )
                    }
                  />
                  <SecondaryButton
                    label="Remove"
                    isDisabled={sending}
                    onClick={() =>
                      setQueryRows(queryRows.filter((_, i) => i !== index))
                    }
                  />
                </Spacings.Inline>
              ))}
              <Spacings.Inline scale="s" justifyContent="space-between">
                <SecondaryButton
                  label="Add new"
                  iconLeft={<PlusThinIcon />}
                  isDisabled={sending}
                  onClick={() =>
                    setQueryRows([...queryRows, { key: '', value: '' }])
                  }
                />
                <SecondaryButton
                  label="Reset"
                  iconLeft={<RevertIcon />}
                  isDisabled={sending}
                  onClick={() => setQueryRows([])}
                />
              </Spacings.Inline>
              {(endpoint === 'Order' || isCreate) && queryRows.length ? (
                <Text.Detail>
                  commercetools operations do not support query parameters.
                </Text.Detail>
              ) : null}
              {!queryValid ? (
                <Text.Detail>
                  Query keys must be nonempty and unique.
                </Text.Detail>
              ) : null}
            </Spacings.Stack>
          </details>
        </Spacings.Stack>
        <Spacings.Stack scale="m">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid #e5e7eb',
              paddingBottom: '8px',
            }}
          >
            <Text.Subheadline as="h4">Response</Text.Subheadline>
            <Spacings.Inline scale="s">
              <SecondaryButton
                label="Copy response"
                iconLeft={<CopyIcon />}
                isDisabled={!result}
                onClick={() => {
                  if (result) void copy(JSON.stringify(result.body, null, 2));
                }}
              />
              <SecondaryButton
                label="Download response"
                iconLeft={<DownloadIcon />}
                isDisabled={!result}
                onClick={download}
              />
            </Spacings.Inline>
          </div>
          {!result ? (
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                minHeight: 160,
              }}
            >
              <Text.Body>Click Send to get a response</Text.Body>
            </div>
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
              </Spacings.Inline>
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
