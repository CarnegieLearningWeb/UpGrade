/**
 * Centralized configuration for all "Learn more" documentation links
 * used throughout the UpGrade application.
 */

import { environment } from '../../../environments/environment';

/**
 * Root of the UpGrade documentation site: embedded on the Documentation page and the base of every learn-more link.
 * Deploy builds point the env file's documentationUrl at this version's docs when GitBook has them (set_build_variables.js).
 * The hardcoded URL is a last resort for an env file without documentationUrl.
 */
export const DOCUMENTATION_URL =
  environment.documentationUrl || 'https://upgrade-platform.gitbook.io/upgrade-documentation';

export interface LearnMoreLink {
  url: string;
  description: string;
}

/**
 * Record of all learn-more links used in the application.
 * To add a new link, simply add it to this object - the LearnMoreLinkKey type is automatically derived.
 * Build each url from DOCUMENTATION_URL so it follows the env file's documentation root.
 */
export const LEARN_MORE_LINKS = {
  'glossary.context': {
    url: `${DOCUMENTATION_URL}/glossary#app-context`,
    description: 'Glossary definition of app context',
  },
  'glossary.condition': {
    url: `${DOCUMENTATION_URL}/glossary#condition`,
    description: 'Glossary definition of condition',
  },
  'glossary.decisionPoint': {
    url: `${DOCUMENTATION_URL}/glossary#decision-point`,
    description: 'Glossary definition of decision points',
  },
  'glossary.excludeIfReached': {
    url: `${DOCUMENTATION_URL}/glossary#exclude-if-reached`,
    description: 'Glossary definition of exclude if reached',
  },
  'glossary.payload': {
    url: `${DOCUMENTATION_URL}/glossary#payload`,
    description: 'Glossary definition of payloads',
  },
  'guide.add-lists': {
    url: `${DOCUMENTATION_URL}/working-with-segments#add-lists`,
    description: 'Add list section of the segments guide',
  },
  'guide.metrics': {
    url: `${DOCUMENTATION_URL}/developer-guide/reference/metrics`,
    description: 'Developer guide for metrics configuration',
  },
  'guide.featureFlag': {
    url: `${DOCUMENTATION_URL}/creating-a-feature-flag#step-2-define-the-feature-flag-properties`,
    description: 'Feature flag properties setup guide',
  },
  'guide.importing-entities': {
    url: `${DOCUMENTATION_URL}/importing-and-exporting-items`,
    description: 'Importing entities section of the segments guide',
  },
  'guide.thompsonSamplingConfigurable': {
    url: `${DOCUMENTATION_URL}/creating-an-adaptive-experiment/thompson-sampling-configurable`,
    description: 'Thompson sampling configuration guide',
  },
} as const;

export type LearnMoreLinkKey = keyof typeof LEARN_MORE_LINKS;
