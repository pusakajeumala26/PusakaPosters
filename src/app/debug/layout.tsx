import { notFound } from 'next/navigation';

/** Halaman debug hanya untuk pengembangan lokal. */
export default function DebugLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === 'production') notFound();
  return children;
}
