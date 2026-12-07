// Package the Astro output with the enquiry endpoint as a self-contained Sites Worker.
import {readdir, readFile, mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.woff2':'font/woff2','.woff':'font/woff'};
const assets = {};
for (const file of await readdir('dist', {recursive:true, withFileTypes:true})) {
  if (!file.isFile()) continue;
  const absolute = path.resolve(file.parentPath, file.name);
  const url = '/' + path.relative(path.resolve('dist'), absolute).split(path.sep).join('/');
  assets[url] = [types[path.extname(url)] || 'application/octet-stream', (await readFile(absolute)).toString('base64')];
}
const handler = await readFile('server/enquiries.mjs','utf8');
const worker = `
export default {
  async fetch(request, env) {
    const pathname = new URL(request.url).pathname;
    if (pathname === '/api/enquiries') {
      return receiveEnquiry(request, ({id,name,email,vehicle,message}) =>
        env.DB.prepare(insertEnquiry).bind(id,name,email,vehicle,message).run());
    }
    const asset = assets[pathname === '/' ? '/index.html' : pathname];
    if (!Array.isArray(asset)) return new Response('Page not found', {status:404});
    return new Response(request.method === 'HEAD' ? null : Uint8Array.from(atob(asset[1]), c => c.charCodeAt(0)), {
      headers: {'Content-Type': asset[0]}
    });
  }
};`;
await mkdir('dist/server', {recursive:true});
await writeFile('dist/server/index.js',handler+'\nconst assets = '+JSON.stringify(assets)+';\n'+worker);
