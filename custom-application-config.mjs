import { entryPointUriPath, PERMISSIONS } from './src/constants';

/**
 * @type {import('@commercetools-frontend/application-config').ConfigOptionsForCustomApplication}
 */
const config = {
  name: 'Dabus Scheduled Jobs',
  entryPointUriPath,
  cloudIdentifier: 'aws-us',
  mcApiUrl: '${env:MC_API_URL}',
  additionalEnv: {
    dabusServiceUrl: '${env:DABUS_SERVICE_URL}',
  },
  env: {
    development: {
      initialProjectKey: '${env:PROJECT_KEY}',
    },
    production: {
      applicationId: '${env:APPLICATION_ID}',
      url: '${env:APPLICATION_URL}',
    },
  },
  oAuthScopes: {
    view: ['view_orders'],
    manage: [],
  },
  headers: {
    csp: {
      'connect-src': [
        'self',
        '${env:DABUS_SERVICE_URL}',
        'https://*.preview.commercetools.app',
      ],
    },
  },
  icon: '${path:@commercetools-frontend/assets/application-icons/rocket.svg}',
  mainMenuLink: {
    defaultLabel: 'Dabus Jobs',
    labelAllLocales: [],
    permissions: [PERMISSIONS.View],
  },
};

export default config;
