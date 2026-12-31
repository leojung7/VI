import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const distDir = resolve(__dirname, '../extension/dist');
const manifestPath = join(distDir, 'manifest.json');

const errors = [];
const warnings = [];

if (!existsSync(manifestPath)) {
  console.error(`ERROR: Missing built manifest at ${manifestPath}. Run npm run build:extension first.`);
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

// 1. Basic MV3 requirements
if (manifest.manifest_version !== 3) {
  errors.push(`manifest_version must be 3, got ${String(manifest.manifest_version)}`);
}
if (!manifest.name || typeof manifest.name !== 'string') {
  errors.push('manifest.name is required');
}
if (!manifest.version || !/^\d+(\.\d+){0,3}$/.test(manifest.version)) {
  errors.push(`manifest.version is invalid: ${String(manifest.version)}`);
}

// 2. Check referenced files exist
const filesToCheck = [];
if (manifest.background?.service_worker) filesToCheck.push(manifest.background.service_worker);
if (manifest.action?.default_popup) filesToCheck.push(manifest.action.default_popup);
if (manifest.icons) {
  for (const iconPath of Object.values(manifest.icons)) {
    if (typeof iconPath === 'string') filesToCheck.push(iconPath);
  }
}
if (manifest.action?.default_icon) {
  for (const iconPath of Object.values(manifest.action.default_icon)) {
    if (typeof iconPath === 'string') filesToCheck.push(iconPath);
  }
}
// Expect content.js and offscreen.html/js to exist because they are dynamically invoked
filesToCheck.push('content.js', 'offscreen.html', 'offscreen.js');

for (const rel of new Set(filesToCheck)) {
  const full = join(distDir, rel);
  if (!existsSync(full)) {
    errors.push(`Missing referenced extension file: ${rel}`);
  }
}

// 3. Minimal permissions check (warn on broad permissions)
const forbiddenHostPatterns = ['<all_urls>', '*://*/*', 'http://*/*', 'https://*/*'];
for (const perm of manifest.host_permissions ?? []) {
  if (forbiddenHostPatterns.includes(perm)) {
    errors.push(`Overly broad host_permissions entry detected: ${perm}`);
  }
}
if ((manifest.permissions ?? []).includes('tabs')) {
  warnings.push('Permission "tabs" requested; evaluate whether "activeTab" is sufficient.');
}

// 4. externally_connectable safety check
const externalMatches = manifest.externally_connectable?.matches ?? [];
for (const match of externalMatches) {
  if (forbiddenHostPatterns.includes(match) || match.includes('*://*')) {
    errors.push(`Overly broad externally_connectable match pattern: ${match}`);
  }
}

// 5. Simple secret/API key leak scan across built dist files (extension + website if present)
const secretPatterns = [
  /AIza[0-9A-Za-z\-_]{35}/,
  /sk-[A-Za-z0-9]{20,}/,
  /ghp_[A-Za-z0-9]{36}/,
  /gho_[A-Za-z0-9]{36}/,
  /AKIA[0-9A-Z]{16}/,
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:fx/,
  /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/,
];

function walkFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...walkFiles(full));
    } else if (/\.(js|html|css|json)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

const dirsToScan = [distDir];
const websiteDistDir = resolve(__dirname, '../website/dist');
if (existsSync(websiteDistDir)) {
  dirsToScan.push(websiteDistDir);
}

for (const dir of dirsToScan) {
  for (const file of walkFiles(dir)) {
    const content = readFileSync(file, 'utf8');
    for (const pattern of secretPatterns) {
      if (pattern.test(content)) {
        errors.push(`Potential secret pattern (${pattern}) found in ${file}`);
      }
    }
  }
}

if (warnings.length > 0) {
  console.warn('Warnings:');
  for (const w of warnings) console.warn(`  - ${w}`);
}

if (errors.length > 0) {
  console.error('Extension validation FAILED:');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`Extension validation PASSED (${manifest.name} v${manifest.version}, MV${manifest.manifest_version}).`);
console.log(`Permissions: ${(manifest.permissions ?? []).join(', ') || '(none)'}`);
console.log(`Optional host permissions: ${(manifest.optional_host_permissions ?? []).join(', ') || '(none)'}`);
console.log(`Externally connectable: ${externalMatches.join(', ') || '(none)'}`);
