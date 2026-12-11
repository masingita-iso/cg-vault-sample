// Runs rls_test.sql against schema.sql in an in-process Postgres (PGlite). `npm run test:db`
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const dir = new URL('.', import.meta.url);
const schema = readFileSync(new URL('../schema.sql', dir), 'utf8');
const sql = readFileSync(new URL('rls_test.sql', dir), 'utf8')
  .replace('\\i /work/schema.sql', () => schema)
  .split('\n')
  .filter((line) => !/^\\(set|echo)/.test(line))
  .join('\n');

const db = new PGlite();
try {
  await db.exec(sql, { onNotice: (n) => console.log(n.message) });
  console.log('ALL RLS CHECKS PASSED');
} catch (e) {
  console.error('FAILED:', e.message);
  process.exitCode = 1;
}
await db.close();
