var fs = require('fs');
var envVars = require('./settings.env.js');
var { version } = require('./package.json');
replace = require('replace-in-file');

var replacements = [];
var envKeys = Object.keys(envVars);
var environment = process.env.ENV || 'qa';
var envFile = `projects/upgrade/src/environments/environment.${environment}.ts`;
for (var i in envKeys) {
  var replacement = {};
  replacement['search'] = new RegExp('%' + envKeys[i] + '%', 'g');
  replacement['replace'] = envVars[envKeys[i]];

  replacements.push(replacement);
}

console.log(`Beginning pre build environment string replacements in environments.${environment}.ts files`);
for (var i in replacements) {
  try {
    const changedFiles = replace.sync({
      files: [envFile],
      from: replacements[i].search,
      to: replacements[i].replace,
      allowEmptyPaths: false,
    });
  } catch (error) {
    console.error('Error occurred:', error);
  }
}
console.log('Pre build environment string replacements complete.');

/**
 * Points documentationUrl at the docs for this frontend's version (<documentationUrl>/<major>.<minor> of
 * package.json) when GitBook has them, and otherwise leaves the unversioned URL, which always works. Checked
 * here at build time because GitBook sends no CORS headers, so the browser can't check.
 */
async function useVersionedDocumentationUrl() {
  const source = fs.readFileSync(envFile, 'utf8');
  const match = source.match(/documentationUrl: '([^']+)'/);
  if (!match) {
    console.log(`No documentationUrl in ${envFile}; skipping the documentation version check.`);
    return;
  }
  const baseUrl = match[1];
  const majorMinor = version.split('.').slice(0, 2).join('.');
  // yarn runs this script again before build:project, after it already ran as its own step
  if (baseUrl.endsWith(`/${majorMinor}`)) {
    console.log(`documentationUrl is already versioned: ${baseUrl}`);
    return;
  }
  const versionedUrl = `${baseUrl}/${majorMinor}`;
  try {
    const response = await fetch(versionedUrl, { method: 'HEAD', signal: AbortSignal.timeout(10000) });
    if (!response.ok) {
      console.log(`${versionedUrl} returned ${response.status}; keeping documentationUrl ${baseUrl}`);
      return;
    }
  } catch (error) {
    console.log(`Could not reach ${versionedUrl} (${error.message}); keeping documentationUrl ${baseUrl}`);
    return;
  }
  fs.writeFileSync(envFile, source.replace(match[0], `documentationUrl: '${versionedUrl}'`));
  console.log(`documentationUrl set to ${versionedUrl}`);
}

useVersionedDocumentationUrl().catch((error) => console.error('Error occurred:', error));
