import assert from 'node:assert/strict';
import test from 'node:test';
import { withExplicitPostgresSslMode } from '../src/lib/postgres-url';

test('explicitly uses verify-full while preserving other PostgreSQL URL parameters', () => {
  const connectionString = withExplicitPostgresSslMode(
    'postgresql://app:secret@db.example:5432/neondb?sslmode=require&pgbouncer=true&connection_limit=5',
  );
  const url = new URL(connectionString);

  assert.equal(url.searchParams.get('sslmode'), 'verify-full');
  assert.equal(url.searchParams.get('pgbouncer'), 'true');
  assert.equal(url.searchParams.get('connection_limit'), '5');
  assert.equal(url.hostname, 'db.example');
});

test('rejects non-PostgreSQL connection URLs', () => {
  assert.throws(() => withExplicitPostgresSslMode('https://db.example/path'), /PostgreSQL protocol/);
});
