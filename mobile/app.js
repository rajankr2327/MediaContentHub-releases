const $ = (id) => document.getElementById(id);
const ACCEPT = { img2pdf: 'image/*', merge: 'application/pdf', pages: 'application/pdf', rotate: 'application/pdf', image: 'image/*' };
let urls = [];

function clear() {
  urls.forEach(URL.revokeObjectURL); urls = [];
  $('out').replaceChildren(); $('status').textContent = '';
}
function setup() {
  const t = $('tool').value;
  clear(); $('files').value = '';
  $('files').accept = ACCEPT[t]; $('files').multiple = !['pages', 'rotate'].includes(t);
  document.querySelectorAll('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === t));
  $('pagesBox').hidden = t !== 'pages'; $('imageBox').hidden = t !== 'image';
}
function offer(data, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type })); urls.push(a.href);
  a.download = name; a.textContent = 'Save ' + name; $('out').append(a);
}
async function redraw(file, type, longest) {
  const bmp = await createImageBitmap(file);
  const k = longest ? Math.min(1, longest / Math.max(bmp.width, bmp.height)) : 1;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext('2d');
  if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  const blob = await new Promise((done) => c.toBlob(done, type, 0.9));
  if (!blob) throw new Error('This image is too large for this phone.');
  return { blob, width: c.width, height: c.height };
}
function parsePages(text, count) {
  const list = [];
  for (const part of text.split(',')) {
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    const from = m && +m[1], to = m && +(m[2] || m[1]);
    if (!m || from < 1 || to > count || from > to) throw new Error(`Enter pages between 1 and ${count}, like 1-3,5.`);
    for (let p = from; p <= to; p++) list.push(p - 1);
  }
  return list;
}
async function run() {
  const t = $('tool').value, files = [...$('files').files];
  clear();
  if (!files.length) throw new Error('Choose a file first.');
  if (t === 'image') {
    for (const f of files) {
      const ext = $('format').value;
      const { blob } = await redraw(f, 'image/' + ext, +$('size').value);
      // Browsers that cannot write a format hand back PNG, so name the file by what was made.
      offer(blob, f.name.replace(/\.[^.]*$/, '') + '-new.' + blob.type.split('/')[1].replace('jpeg', 'jpg'), blob.type);
    }
    return;
  }
  const { PDFDocument, degrees } = PDFLib;
  const out = await PDFDocument.create();
  for (const f of files) {
    if (t === 'img2pdf') {
      const { blob, width, height } = await redraw(f, 'image/jpeg', 2400);
      const img = await out.embedJpg(await blob.arrayBuffer());
      out.addPage([width, height]).drawImage(img, { x: 0, y: 0, width, height });
    } else {
      const src = await PDFDocument.load(await f.arrayBuffer());
      const wanted = t === 'pages' ? parsePages($('pages').value, src.getPageCount()) : src.getPageIndices();
      for (const page of await out.copyPages(src, wanted)) {
        if (t === 'rotate') page.setRotation(degrees((page.getRotation().angle + 90) % 360));
        out.addPage(page);
      }
    }
  }
  offer(await out.save(), { img2pdf: 'images.pdf', merge: 'merged.pdf', pages: 'pages.pdf', rotate: 'rotated.pdf' }[t], 'application/pdf');
}
$('tool').onchange = setup;
document.querySelectorAll('[data-tool]').forEach((b) => { b.onclick = () => { $('tool').value = b.dataset.tool; setup(); }; });
$('go').onclick = async () => {
  $('go').disabled = true;
  try { const job = run(); $('status').textContent = 'Working…'; await job; $('status').textContent = 'Ready.'; }
  catch (e) { $('status').textContent = /encrypted/i.test(e.message) ? 'Password-protected PDFs are not supported.' : e.message; }
  $('go').disabled = false;
};
setup();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
