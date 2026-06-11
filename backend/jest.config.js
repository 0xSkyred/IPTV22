const path = require('path');

module.exports = {
  testEnvironment: 'node',
  // Allow production modules to resolve packages from backend/node_modules
  moduleDirectories: ['node_modules', path.resolve(__dirname, 'node_modules')],
};
