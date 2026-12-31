// Keeps the one list shown at /kyle. Anyone can read it, and only a browser with the owner's key can replace it.
import { createHash, timingSafeEqual } from 'node:crypto';
import { get, put } from '@vercel/blob';
import { listToText, textToList } from '../src/storage.js';

const FILE = 'kyle.json';
const hash = (text) => createHash('sha256').update(text).digest();

export async function GET() {
  const file = await get(FILE, { access: 'private', useCache: false });
  if (!file) return new Response('Nothing shared yet', { status: 404 });
  return new Response(file.stream, {
    headers: {
      'Content-Type': 'application/json',
      // Vercel answers repeat visits itself for 30 seconds, so many visitors cost only a few reads.
      'Cache-Control': 'public, max-age=0, s-maxage=30',
    },
  });
}

export async function POST(request) {
  const key = process.env.LIST_KEY;
  const given = request.headers.get('authorization') ?? '';
  if (!key || !timingSafeEqual(hash(given), hash(`Bearer ${key}`))) return new Response('Wrong key', { status: 401 });

  const items = textToList(await request.text());
  if (!items) return new Response('Not a valid list', { status: 400 });
  await put(FILE, listToText(items), { access: 'private', allowOverwrite: true, contentType: 'application/json' });
  return new Response(null, { status: 204 });
}
