const test = require('node:test'), assert = require('node:assert/strict'), { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const PORT = 18000 + process.pid % 1000, U = `http://127.0.0.1:${PORT}/api/`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'resikan-'));
let srv, cookie = '';
const mulai = env => new Promise(r => {
  srv = spawn(process.execPath, ['--no-warnings', path.join(__dirname, '..', 'server.js')], { env: { ...process.env, SANDI: '', ALAMAT: '', PORT, BERKAS_DATA: path.join(dir, 'uji.db'), ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  srv.stdout.once('data', r);
});
const henti = () => new Promise(r => { srv.once('exit', r); srv.kill(); });
async function api(jalur, metode = 'GET', isi, head = {}) {
  const r = await fetch(U + jalur, { method: metode, headers: { ...(isi && { 'content-type': 'application/json' }), cookie, ...head }, body: isi && JSON.stringify(isi) });
  return { status: r.status, ...(await r.json()), kue: r.headers.get('set-cookie')?.split(';')[0] };
}
const config = { bank: 'Uji', min: 5000, poin: 100, alamat: 'https://bank.example.com', jenis: [{ nama: 'Botol', cat: 'plastik', unit: 'kg', harga: 3000 }] };
const awal = { nama: 'Ani', sandi: 'sandi-uji-1', config };
const setor = (i, r) => ({ i, k: 'in', r, l: [{ n: 'Botol', c: 'plastik', u: 'kg', q: r / 3000, r }] });

test.before(() => mulai());
test.after(async () => { await henti(); fs.rmSync(dir, { recursive: true }); });

test('setelan awal hanya dari komputer server, dan hanya sekali', async () => {
  const s = await api('sesi'); assert.equal(s.awal, true); assert.equal(s.diServer, true);
  assert.equal((await api('awal', 'POST', awal, { 'cf-connecting-ip': '203.0.113.5' })).status, 403);
  assert.equal((await api('masuk', 'POST', { nama: 'x', sandi: '' })).status, 403);
  assert.equal((await api('awal', 'POST', { ...awal, sandi: 'pendek' })).status, 400);
  assert.equal((await api('awal', 'POST', { ...awal, config: { ...config, alamat: 'javascript:1' } })).status, 400);
  assert.equal((await api('awal', 'POST', { ...awal, logo: { 192: 'AAAA' } })).status, 400);
  assert.equal((await api('sesi')).awal, true);
  const r = await api('awal', 'POST', awal); assert.equal(r.status, 200); cookie = r.kue;
  assert.equal((await api('awal', 'POST', { ...awal, nama: 'Lain' })).status, 403);
  assert.equal((await api('data')).config.bank, 'Uji');
});

test('saldo tidak bisa minus dan riwayat tidak bisa diubah', async () => {
  await api('nasabah/123456', 'POST', { nama: 'Budi' });
  let { v, data } = await api('nasabah/123456');
  assert.equal((await api('nasabah/123456', 'PUT', { v, patch: { tx: [setor('tx-1', 9000)] } })).status, 200);
  ({ v, data } = await api('nasabah/123456'));
  const tarik = (i, r) => api('nasabah/123456', 'PUT', { v, patch: { tx: [...data.tx, { i, k: 'out', r }] } });
  assert.equal((await tarik('tx-2', 9001)).status, 400);
  assert.equal((await api('nasabah/123456', 'PUT', { v, patch: { tx: [] } })).status, 400);
  assert.deepEqual((await Promise.all([tarik('tx-3', 9000), tarik('tx-4', 9000)])).map(r => r.status).sort(), [200, 409]);
  assert.equal((await api('saldo', 'POST', { id: '123456', kode: data.kunci }, { cookie: '' })).saldo, 0);
  assert.equal((await api('saldo', 'POST', { id: '123456', kode: 'AAAAAAAA' }, { cookie: '' })).status, 403);
  assert.equal((await api('data', 'GET', null, { cookie: '' })).status, 401);
});

test('ganti sandi menggugurkan sesi lain', async () => {
  const lain = (await api('masuk', 'POST', { nama: 'Cici', sandi: awal.sandi })).kue;
  assert.equal((await api('sandi', 'POST', { lama: 'salah-sekali', baru: 'sandi-uji-2' })).status, 403);
  const r = await api('sandi', 'POST', { lama: awal.sandi, baru: 'sandi-uji-2' }); assert.equal(r.status, 200); cookie = r.kue;
  assert.equal((await api('data')).status, 200);
  assert.equal((await api('data', 'GET', null, { cookie: lain })).status, 401);
  assert.equal((await api('masuk', 'POST', { nama: 'Cici', sandi: awal.sandi })).status, 403);
});

test('data bertahan, dan SANDI di berkas menolong saat lupa sandi', async () => {
  await henti(); await mulai({ SANDI: 'sandi-darurat' });
  assert.equal((await api('data')).status, 401);
  const r = await api('masuk', 'POST', { nama: 'Ani', sandi: 'sandi-darurat' }); assert.equal(r.status, 200); cookie = r.kue;
  assert.equal((await api('data')).nasabah.length, 1);
});
