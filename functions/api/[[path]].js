import { createApi } from '../_lib/core.js';
import { D1Store } from '../_lib/d1-store.js';

export async function onRequest(context) {
  const api = createApi({
    store: new D1Store(context.env.DB),
    env: context.env,
  });
  return api(context.request);
}
