import { getStore } from '@netlify/blobs';
import { handleSync } from '../../server/sync-core';

/* Netlify Function: saves and loads progress by personal sync code (see server/sync-core.ts). */
export default async (req: Request) => {
  const store = getStore({ name: 'progress', consistency: 'strong' });
  return handleSync(req, {
    get: key => store.get(key, { type: 'text' }),
    set: async (key, value) => {
      await store.set(key, value);
    },
  });
};

export const config = { path: '/api/sync' };
