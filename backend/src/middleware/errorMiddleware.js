import { ZodError } from 'zod';
export function notFound(_req, res) {
  res.status(404).json({ error: 'Not found.' });
}
export function errorHandler(err, _req, res, _next) {
  if (res.headersSent) return;
  if (err instanceof ZodError)
    return res.status(400).json({
      error: 'Invalid request.',
      details: err.issues.map((x) => ({ path: x.path.join('.'), message: x.message })),
    });
  if (err?.code === 11000)
    return res.status(409).json({ error: 'A record with those values already exists.' });
  console.error('[api]', err);
  res
    .status(Number(err.status) || 500)
    .json({ error: Number(err.status) ? err.message : 'Internal server error.' });
}
