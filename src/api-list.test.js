import { beforeEach, expect, it, vi } from 'vitest';
import items from './data/anime.json';
import { listToText } from './storage.js';

let file;
vi.mock('@vercel/blob', () => ({
  get: async () => (file ? { stream: file } : null),
  put: async (name, text) => { file = text; },
}));
const { GET, POST } = await import('../api/list.js');

const send = (key, body) => POST(new Request('https://x/api/list', { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body }));

beforeEach(() => {
  file = null;
  vi.stubEnv('LIST_KEY', 'secret');
});

it('lets anyone read what the owner saved', async () => {
  expect((await GET()).status).toBe(404);
  expect((await send('secret', listToText(items))).status).toBe(204);
  expect((await (await GET()).json()).items).toEqual(items);
});

it('refuses a wrong key, a missing key setting and broken lists', async () => {
  expect((await send('wrong', listToText(items))).status).toBe(401);
  expect((await send('secret', '{"version":1,"items":[{}]}')).status).toBe(400);
  vi.stubEnv('LIST_KEY', '');
  expect((await send('', listToText(items))).status).toBe(401);
  expect(file).toBeNull();
});
