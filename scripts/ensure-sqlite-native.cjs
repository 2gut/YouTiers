const installedVersion = require('better-sqlite3/package.json').version;
const nodeMajor = Number(process.versions.node.split('.')[0]);

if (nodeMajor < 22) {
  console.error(`YouTiers requires Node.js 22 or newer; detected ${process.versions.node}.`);
  process.exit(1);
}

if (Number(installedVersion.split('.')[0]) < 13) {
  console.error(`better-sqlite3 ${installedVersion} is the old ABI-specific build.`);
  console.error('Run "npm install" to install the Node-API version that works across Node.js 22 and 24.');
  process.exit(1);
}

try {
  const Database = require('better-sqlite3');
  const probe = new Database(':memory:');
  probe.close();
  console.log(`SQLite ${installedVersion} is ready on Node.js ${process.versions.node}.`);
} catch (error) {
  console.error('The bundled SQLite binary could not be loaded:', error.message);
  console.error('Run "npm install" to restore the platform binary.');
  process.exit(1);
}
