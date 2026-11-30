// Settings added on top of app.json.
// WEB_BASE_PATH is set only when building the web app, which lives in a sub-folder
// of its website (see scripts/build-web-app.mjs). Phone builds are not affected.
const process = require('node:process');

module.exports = ({ config }) => {
  const baseUrl = process.env.WEB_BASE_PATH;
  return baseUrl ? { ...config, experiments: { ...config.experiments, baseUrl } } : config;
};
