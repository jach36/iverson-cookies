import { getMenu } from '../../lib/square.js';
export async function onRequestGet(ctx) {
  try { return Response.json(await getMenu(ctx), { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return Response.json({ error: 'menu' }, { status: 503 }); }
}
