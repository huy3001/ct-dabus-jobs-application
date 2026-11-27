import { PageUnauthorized } from '@commercetools-frontend/application-components';
import { RestrictedByPermissions } from '@commercetools-frontend/permissions';
import Spacings from '@commercetools-uikit/spacings';
import JobsDashboard from './components/jobs-dashboard';
import { JOBS_PERMISSIONS } from './constants';

const ApplicationRoutes = () => (
  <Spacings.Inset scale="l">
    <RestrictedByPermissions
      permissions={[...JOBS_PERMISSIONS]}
      unauthorizedComponent={PageUnauthorized}
    >
      <JobsDashboard />
    </RestrictedByPermissions>
  </Spacings.Inset>
);

ApplicationRoutes.displayName = 'ApplicationRoutes';

export default ApplicationRoutes;
