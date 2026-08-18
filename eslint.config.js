const nextConfig = require('eslint-config-next');

module.exports = [
  ...nextConfig,
  {
    ignores: ['playwright-report/**', 'test-results/**']
  }
];
