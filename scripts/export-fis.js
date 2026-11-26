// Writes the cendol FIS config to fis-config.json (for the progress report).
// Usage: npm run export-fis
import { writeFileSync } from 'node:fs';
import { cendolConfig } from '../src/fuzzy/cendolFIS.js';

const out = new URL('../fis-config.json', import.meta.url);
writeFileSync(out, JSON.stringify(cendolConfig, null, 2) + '\n');
console.log('Wrote fis-config.json');
