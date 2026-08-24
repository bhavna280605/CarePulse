const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

console.log('Packaging complete source code into zip archive...');

const rootDir = path.resolve(__dirname, '..');
const outputPath = path.join(rootDir, 'healthcare-appointment-manager.zip');

const zip = new AdmZip();

const ignoreDirs = ['node_modules', '.next', '.git', '.gemini'];
const ignoreFiles = ['healthcare-appointment-manager.zip', 'dev.db-journal'];

function addFilesRecursively(dir, zipPath) {
  const items = fs.readdirSync(dir);
  for (const item of items) {
    const fullPath = path.join(dir, item);
    const relZipPath = zipPath ? `${zipPath}/${item}` : item;
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      if (!ignoreDirs.includes(item)) {
        addFilesRecursively(fullPath, relZipPath);
      }
    } else {
      if (!ignoreFiles.includes(item)) {
        zip.addLocalFile(fullPath, path.dirname(relZipPath));
      }
    }
  }
}

try {
  addFilesRecursively(rootDir, '');
  zip.writeZip(outputPath);
  console.log(`Successfully generated zip deliverable: ${outputPath}`);
} catch (err) {
  console.error('Failed to create zip package:', err);
  process.exit(1);
}
