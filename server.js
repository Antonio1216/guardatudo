// Descarte — servidor local para rodar no celular (Termux)
// Sem dependências: só precisa do Node.js.  Iniciar:  node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const PORT = +process.env.PORT || 8080;
const HOST = process.env.HOST || '127.0.0.1';            // use HOST=0.0.0.0 para abrir em outros aparelhos do Wi-Fi
const DATA = process.env.GT_DADOS || path.join(__dirname, 'dados');
const REMOTE = process.env.GT_REMOTO || 'gdrive:GuardaTudo';  // nome do remoto do rclone + pasta no Drive
const BACKUP_DELAY = (+process.env.GT_ESPERA || 60) * 1000;  // espera após a última alteração
const BACKUP_EVERY = 6 * 3600 * 1000;                         // e também a cada 6 horas

const FOTOS = path.join(DATA, 'fotos');
const DB = path.join(DATA, 'itens.json');
const PUB = path.join(__dirname, 'public');
fs.mkdirSync(FOTOS, { recursive: true });

// ---------- dados ----------
let itens = {};
try { itens = JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { itens = {}; }
function gravar() {
  const tmp = DB + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(itens, null, 1));
  fs.renameSync(tmp, DB);                 // troca atômica: o arquivo nunca fica pela metade
  agendarBackup();
}
const idOk = s => /^[a-z0-9_-]{4,40}$/i.test(s);
const fotoPath = (id, thumb) => path.join(FOTOS, id + (thumb ? '_t' : '') + '.jpg');
function apagarFoto(id) { for (const t of [0, 1]) fs.rm(fotoPath(id, t), { force: true }, () => {}); }

// ---------- backup no Google Drive (rclone) ----------
const backup = { ativo: false, ultimo: null, ok: null, msg: 'Aguardando primeira alteração', rodando: false };
function temRclone(cb) { execFile('rclone', ['version'], err => cb(!err)); }
let timer = null;
function agendarBackup() { clearTimeout(timer); timer = setTimeout(fazerBackup, BACKUP_DELAY); backup.msg = 'Backup agendado'; }
function fazerBackup(cb) {
  if (backup.rodando) return cb && cb();
  temRclone(tem => {
    backup.ativo = tem;
    if (!tem) { backup.msg = 'rclone não instalado — backup do Google desligado'; return cb && cb(); }
    backup.rodando = true; backup.msg = 'Enviando para o Google Drive…';
    const dia = new Date().toISOString().slice(0, 10);
    // sync espelha a pasta; o que for apagado vai para a "lixeira" do Drive, nada se perde
    execFile('rclone', ['sync', DATA, REMOTE + '/atual', '--backup-dir', REMOTE + '/lixeira/' + dia, '--exclude', '*.tmp'],
      { timeout: 30 * 60 * 1000 }, (err, _o, se) => {
        backup.rodando = false; backup.ultimo = Date.now(); backup.ok = !err;
        backup.msg = err ? 'Falhou: ' + String(se || err.message).split('\n').filter(Boolean).pop() : 'Backup no Google Drive concluído';
        console.log(new Date().toLocaleString('pt-BR'), backup.msg);
        cb && cb();
      });
  });
}
setInterval(() => fazerBackup(), BACKUP_EVERY);
temRclone(t => { backup.ativo = t; if (!t) backup.msg = 'rclone não instalado — backup do Google desligado'; });

// ---------- HTTP ----------
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
function json(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); }
function corpo(req, max, cb) {
  const partes = []; let n = 0;
  req.on('data', c => { n += c.length; if (n > max) { req.destroy(); } else partes.push(c); });
  req.on('end', () => cb(Buffer.concat(partes)));
}
function arquivo(res, f, cache) {
  fs.stat(f, (e, s) => {
    if (e || !s.isFile()) { res.writeHead(404); return res.end('Não encontrado'); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Content-Length': s.size, 'Cache-Control': cache || 'no-cache' });
    fs.createReadStream(f).pipe(res);
  });
}

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = decodeURIComponent(u.pathname);
  try {
    if (p === '/api/itens' && req.method === 'GET') return json(res, 200, Object.values(itens));

    let m = p.match(/^\/api\/itens\/([^/]+)$/);
    if (m && idOk(m[1])) {
      const id = m[1];
      if (req.method === 'PUT') return corpo(req, 2e6, b => {
        let it; try { it = JSON.parse(b); } catch { return json(res, 400, { erro: 'JSON inválido' }); }
        const antes = itens[id];
        it.id = id;
        it.photos = (it.photos || []).filter(idOk).slice(0, 4);
        it.etiquetas = (it.etiquetas || [it.etiqueta]).filter(f => f && idOk(f)).slice(0, 3);
        it.etiqueta = it.etiquetas[0] || '';
        const todas = x => [...(x.photos || []), ...(x.etiquetas || [x.etiqueta])].filter(Boolean);
        if (antes) for (const f of todas(antes)) if (!todas(it).includes(f)) apagarFoto(f);
        itens[id] = it; gravar(); json(res, 200, it);
      });
      if (req.method === 'DELETE') {
        const it = itens[id]; if (it) { [...(it.photos || []), ...(it.etiquetas || [it.etiqueta])].filter(Boolean).forEach(apagarFoto); delete itens[id]; gravar(); }
        return json(res, 200, { ok: true });
      }
    }

    m = p.match(/^\/api\/fotos\/([^/]+)$/);
    if (m && idOk(m[1])) {
      const thumb = u.searchParams.get('t') === '1';
      if (req.method === 'PUT') return corpo(req, 40e6, b => {
        if (b[0] !== 0xff || b[1] !== 0xd8) return json(res, 400, { erro: 'Envie JPEG' });
        fs.writeFile(fotoPath(m[1], thumb), b, e => e ? json(res, 500, { erro: e.message }) : json(res, 200, { ok: true }));
      });
      if (req.method === 'DELETE') { apagarFoto(m[1]); return json(res, 200, { ok: true }); }
    }

    m = p.match(/^\/fotos\/([a-z0-9_-]+)\.jpg$/i);
    if (m && req.method === 'GET') return arquivo(res, path.join(FOTOS, m[1] + '.jpg'), 'max-age=31536000, immutable');

    if (p === '/api/backup' && req.method === 'GET') return json(res, 200, backup);
    if (p === '/api/backup' && req.method === 'POST') { clearTimeout(timer); return fazerBackup(() => json(res, 200, backup)); }

    if (req.method === 'GET') {
      const f = path.normalize(path.join(PUB, p === '/' ? 'index.html' : p));
      if (!f.startsWith(PUB)) { res.writeHead(403); return res.end(); }
      return arquivo(res, f);
    }
    res.writeHead(405); res.end();
  } catch (e) { json(res, 500, { erro: e.message }); }
}).listen(PORT, HOST, () => {
  console.log('\n  Descarte rodando!  Abra no navegador:  http://localhost:' + PORT);
  console.log('  Dados em: ' + DATA);
  console.log('  Backup Google: ' + REMOTE + (backup.ativo ? '' : '  (instale e configure o rclone para ativar)') + '\n');
});
