// What the spdf-file function does, apart from Deno: a link's token comes in, and for a live link short-lived download
// addresses of the file's parts go back. Tested by tests/cloud.test.js. env: { url, key (service), fetch }
const BUCKET = 'spdf-files', SECONDS = 600;
export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const gone = () => answer(404, { error: 'This link is not working. It may have been stopped.' });

export async function handle(request, env) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') return answer(405, { error: 'Not allowed.' });
  const token = await request.json().then((b) => b && b.t, () => null);
  if (typeof token !== 'string' || !/^[\w-]{40,80}$/.test(token)) return gone();
  const headers = { apikey: env.key, Authorization: `Bearer ${env.key}`, 'Content-Type': 'application/json' };
  const post = (path, body) => env.fetch(env.url + path, { method: 'POST', headers, body: JSON.stringify(body) });
  const found = await post('/rest/v1/rpc/spdf_file_open', { p_token: token });
  if (!found.ok) return answer(502, { error: 'The database did not answer. Try again.' });
  const row = (await found.json())[0];
  if (!row) return gone();
  const urls = [];
  for (const path of row.paths) {
    const signed = await post(`/storage/v1/object/sign/${BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`, { expiresIn: SECONDS });
    if (!signed.ok) return gone();
    urls.push(`${env.url}/storage/v1${(await signed.json()).signedURL}`);
  }
  return answer(200, { name: row.name, mode: row.mode, urls });
}
