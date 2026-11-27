import DataTable from '@commercetools-uikit/data-table';
import LoadingSpinner from '@commercetools-uikit/loading-spinner';
import { ContentNotification } from '@commercetools-uikit/notifications';
import PrimaryButton from '@commercetools-uikit/primary-button';
import SecondaryButton from '@commercetools-uikit/secondary-button';
import Spacings from '@commercetools-uikit/spacings';
import Stamp from '@commercetools-uikit/stamp';
import Text from '@commercetools-uikit/text';
import useDabusJobs from '../../hooks/useDabusJobs';
import type { PastJobItem, UpcomingJobItem } from '../../types/dabusJobs';

type StatusTone = 'positive' | 'critical' | 'information' | 'neutral';

type StatusBadgeProps = {
  label: string;
  tone: StatusTone;
};

const StatusBadge = ({ label, tone }: StatusBadgeProps) => (
  <Stamp
    isCondensed
    label={label}
    tone={tone === 'neutral' ? 'secondary' : tone}
  />
);

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));

const pastJobColumns = [
  { key: 'jobName', label: 'Job Name' },
  { key: 'entityType', label: 'Entity' },
  { key: 'lastRunAt', label: 'Last Run Time' },
  { key: 'recordsObserved', label: 'Records Observed' },
  { key: 'status', label: 'Status' },
];

const upcomingJobColumns = [
  { key: 'jobName', label: 'Job Name' },
  { key: 'schedule', label: 'Schedule' },
  { key: 'nextRunAt', label: 'Next Scheduled Run' },
  { key: 'enabled', label: 'State' },
];

const JobsDashboard = () => {
  const { data, isLoading, error, refetch } = useDabusJobs();

  return (
    <Spacings.Stack scale="xl">
      <header
        style={{
          alignItems: 'center',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '16px',
          justifyContent: 'space-between',
        }}
      >
        <Spacings.Stack scale="xs">
          <Text.Headline as="h1">Dabus Scheduled Jobs</Text.Headline>
          {data ? (
            <Text.Detail>
              Last refreshed: {formatDateTime(data.fetchedAt)}
            </Text.Detail>
          ) : null}
        </Spacings.Stack>
        <PrimaryButton
          label="Refresh"
          isDisabled={isLoading}
          onClick={() => void refetch()}
        />
      </header>

      {isLoading && !data ? (
        <div role="status" aria-label="Loading jobs">
          <LoadingSpinner maxDelayDuration={0} />
        </div>
      ) : null}

      {error ? (
        <ContentNotification type="error">
          <Spacings.Stack scale="s">
            <Text.Body>{error.message}</Text.Body>
            <SecondaryButton
              label="Retry"
              isDisabled={isLoading}
              onClick={() => void refetch()}
            />
          </Spacings.Stack>
        </ContentNotification>
      ) : null}

      {data ? (
        <>
          <Spacings.Stack scale="m">
            <Text.Subheadline as="h4">
              Past Jobs (Recent Sync Activity)
            </Text.Subheadline>
            <div style={{ overflowX: 'auto' }}>
              <DataTable<PastJobItem>
                columns={pastJobColumns}
                rows={data.pastJobs}
                itemRenderer={(item, column) => {
                  switch (column.key) {
                    case 'jobName':
                      return item.jobName;
                    case 'entityType':
                      return item.entityType;
                    case 'lastRunAt':
                      return item.lastRunAt
                        ? formatDateTime(item.lastRunAt)
                        : '—';
                    case 'recordsObserved':
                      return item.recordsObserved;
                    case 'status':
                      return (
                        <Spacings.Stack scale="xs">
                          <StatusBadge
                            label={item.status}
                            tone={
                              item.status === 'SUCCESS'
                                ? 'positive'
                                : item.status === 'FAILED'
                                ? 'critical'
                                : 'information'
                            }
                          />
                          {item.status === 'FAILED' && item.errorMessage ? (
                            <span title={item.errorMessage}>
                              <Text.Detail>{item.errorMessage}</Text.Detail>
                            </span>
                          ) : null}
                        </Spacings.Stack>
                      );
                    default:
                      return null;
                  }
                }}
              />
            </div>
          </Spacings.Stack>

          <Spacings.Stack scale="m">
            <Text.Subheadline as="h4">
              Upcoming Jobs (Schedule)
            </Text.Subheadline>
            <div style={{ overflowX: 'auto' }}>
              <DataTable<UpcomingJobItem>
                columns={upcomingJobColumns}
                rows={data.upcomingJobs}
                itemRenderer={(item, column) => {
                  switch (column.key) {
                    case 'jobName':
                      return item.jobName;
                    case 'schedule':
                      return (
                        <Spacings.Stack scale="xs">
                          <Text.Body>{item.scheduleLabel}</Text.Body>
                          <code>{item.cronExpression}</code>
                        </Spacings.Stack>
                      );
                    case 'nextRunAt':
                      return formatDateTime(item.nextRunAt);
                    case 'enabled':
                      return (
                        <StatusBadge
                          label={item.enabled ? 'Enabled' : 'Disabled'}
                          tone={item.enabled ? 'positive' : 'neutral'}
                        />
                      );
                    default:
                      return null;
                  }
                }}
              />
            </div>
          </Spacings.Stack>
        </>
      ) : null}
    </Spacings.Stack>
  );
};

JobsDashboard.displayName = 'JobsDashboard';

export default JobsDashboard;
