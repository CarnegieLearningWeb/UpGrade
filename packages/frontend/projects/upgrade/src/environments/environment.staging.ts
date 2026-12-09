import { Environment } from './environment-types';

export const environment: Environment = {
  appName: 'UpGrade',
  envName: 'staging',
  apiBaseUrl: '%API_BASE_URL%',
  production: true,
  test: false,
  baseHrefPrefix: '%BASE_HREF_PREFIX%',
  useHashRouting: true,
  googleClientId: '%GOOGLE_CLIENT_ID%',
  domainName: '',
  metricAnalyticsExperimentDisplayToggle: true,
  documentationUrl: 'https://upgrade-platform.gitbook.io/upgrade-documentation',
};
