export async function receiveEnquiry(request, save) {
  const reply = (status, body) => Response.json(body, {status, headers: {'Cache-Control':'no-store'}});
  if (request.method !== 'POST') return reply(405, {error:'Use the enquiry form to submit a message.'});
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return reply(403, {error:'Submit from this site.'});
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply(415, {error:'Unsupported form data.'});
  if (Number(request.headers.get('content-length')) > 16384) return reply(413, {error:'Your message is too long.'});
  let data;
  try {
    const text = await request.text();
    if (text.length > 16384) return reply(413, {error:'Your message is too long.'});
    data = JSON.parse(text);
  } catch { return reply(400, {error:'Please check your enquiry and try again.'}); }
  const limits = {id:36, name:100, email:254, vehicle:120, message:2000};
  const fields = {};
  for (const [key, max] of Object.entries(limits)) {
    const value = data?.[key];
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) return reply(400, {error:'Please check the form fields and try again.'});
    fields[key] = value.trim();
  }
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(fields.id) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) return reply(400, {error:'Please check your email address and try again.'});
  try {
    await save(fields);
    return reply(201, {reference:fields.id});
  } catch { return reply(503, {error:'Your enquiry could not be saved. Please try again.'}); }
}

export const insertEnquiry = 'INSERT INTO enquiries (id, name, email, vehicle, message) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING';
