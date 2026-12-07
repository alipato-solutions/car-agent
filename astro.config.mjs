import { defineConfig } from 'astro/config';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { receiveEnquiry, insertEnquiry } from './server/enquiries.mjs';

function serveEnquiries(server) {
  mkdirSync('.astro', {recursive:true});
  const db = new DatabaseSync('.astro/enquiries.sqlite');
  if (!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='enquiries'").get()) {
    db.exec(readFileSync('drizzle/0000_enquiries.sql','utf8'));
  }
  server.httpServer?.once('close', () => db.close());
  server.middlewares.use('/api/enquiries', async (req, res) => {
    const url = new URL('/api/enquiries', 'http://' + req.headers.host);
    const options = {method:req.method, headers:req.headers};
    if (req.method === 'POST') Object.assign(options, {body:req, duplex:'half'});
    const result = await receiveEnquiry(new Request(url, options), ({id,name,email,vehicle,message}) =>
      db.prepare(insertEnquiry).run(id,name,email,vehicle,message));
    res.writeHead(result.status, Object.fromEntries(result.headers));
    res.end(await result.text());
  });
}
export default defineConfig({vite:{plugins:[{name:'local-enquiries',configureServer:serveEnquiries,configurePreviewServer:serveEnquiries}]}});
