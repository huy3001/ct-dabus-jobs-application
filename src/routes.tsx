import { useState } from 'react';
import { ClassNames } from '@emotion/react';
import { PageUnauthorized } from '@commercetools-frontend/application-components';
import { RestrictedByPermissions } from '@commercetools-frontend/permissions';
import FlatButton from '@commercetools-uikit/flat-button';
import Spacings from '@commercetools-uikit/spacings';
import Text from '@commercetools-uikit/text';
import JobsDashboard from './components/jobs-dashboard';
import WebhookPlayground from './components/webhook-playground/webhook-playground';
import WebhookHistory from './components/webhook-playground/webhook-history';
import { PERMISSIONS } from './constants';

const ApplicationRoutes = () => {
  const [tab, setTab] = useState<'jobs' | 'webhook' | 'history'>('webhook');

  return (
    <Spacings.Inset scale="l">
      <RestrictedByPermissions
        permissions={[PERMISSIONS.View]}
        unauthorizedComponent={PageUnauthorized}
      >
        <Spacings.Stack scale="l">
          <Text.Headline as="h1">Dabus Jobs</Text.Headline>
          <ClassNames>
            {({ css }) => (
              <nav
                aria-label="Dabus Jobs sections"
                className={css({
                  display: 'flex',
                  borderBottom: '1px solid #e5e7eb',
                  overflowX: 'auto',
                  '& button': {
                    flexShrink: 0,
                    padding: '8px 16px',
                    borderBottom: '2px solid transparent',
                    borderRadius: 0,
                  },
                  '& button span': {
                    color: '#4d4d4d',
                    fontSize: '16px',
                    lineHeight: '24px',
                  },
                  '& button:hover span': { color: '#0066cc' },
                  '& button[aria-current="page"]': {
                    borderBottomColor: '#0066cc',
                    fontWeight: 'bold',
                  },
                  '& button[aria-current="page"] span, & button[aria-current="page"]:hover span':
                    { color: '#0066cc' },
                })}
              >
                <FlatButton
                  label="Scheduled Jobs"
                  aria-current={tab === 'jobs' ? 'page' : undefined}
                  tone={tab === 'jobs' ? 'primary' : 'secondary'}
                  onClick={() => setTab('jobs')}
                />
                <FlatButton
                  label="Webhook Playground"
                  aria-current={tab === 'webhook' ? 'page' : undefined}
                  tone={tab === 'webhook' ? 'primary' : 'secondary'}
                  onClick={() => setTab('webhook')}
                />
                <FlatButton
                  label="Webhook History"
                  aria-current={tab === 'history' ? 'page' : undefined}
                  tone={tab === 'history' ? 'primary' : 'secondary'}
                  onClick={() => setTab('history')}
                />
              </nav>
            )}
          </ClassNames>
          {tab === 'jobs' ? (
            <JobsDashboard />
          ) : (
            <RestrictedByPermissions
              permissions={[PERMISSIONS.Manage]}
              unauthorizedComponent={PageUnauthorized}
            >
              {tab === 'webhook' ? <WebhookPlayground /> : <WebhookHistory />}
            </RestrictedByPermissions>
          )}
        </Spacings.Stack>
      </RestrictedByPermissions>
    </Spacings.Inset>
  );
};

ApplicationRoutes.displayName = 'ApplicationRoutes';

export default ApplicationRoutes;
