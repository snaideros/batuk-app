import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const srcShared = path.join(root, 'batuk-partitions', 'src', 'shared');
const dstShared = path.join(root, 'batuk-app-desktop', 'src', 'shared');
const srcRenderer = path.join(root, 'batuk-partitions', 'src', 'renderer');
const dstRenderer = path.join(root, 'batuk-app-desktop', 'src', 'renderer');

fs.cpSync(srcShared, dstShared, { recursive: true, force: true });
fs.cpSync(srcRenderer, dstRenderer, { recursive: true, force: true });
console.log('Synchronisation réussie : src/shared et src/renderer copiés vers batuk-app-desktop.');
