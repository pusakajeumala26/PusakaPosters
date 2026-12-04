const POSTGRES_PROTOCOLS = new Set(['postgres:', 'postgresql:']);

/** Make the driver's current full certificate verification behavior explicit. */
export function withExplicitPostgresSslMode(connectionString: string) {
  const url = new URL(connectionString);
  if (!POSTGRES_PROTOCOLS.has(url.protocol)) {
    throw new Error('DATABASE_URL must use the PostgreSQL protocol.');
  }

  url.searchParams.set('sslmode', 'verify-full');
  return url.toString();
}
