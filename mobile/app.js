const $ = (id) => document.getElementById(id);
const IMAGE_TOOLS = ['img2pdf', 'image', 'imgrotate', 'imgmark', 'imgcrop'];
const ONE_FILE = ['pages', 'delete', 'reorder', 'pdf2img', 'compress'];
const ASK = { imgcrop: 'Shape as width:height (example: 1:1 or 16:9)', pages: 'Pages to keep (example: 1-3,5)', delete: 'Pages to delete (example: 2,4)', reorder: 'New page order (example: 3,1,2)',
  watermark: 'Watermark text', imgmark: 'Watermark text', crop: 'Margin to trim from each side, in percent (1-40)' };
let urls = [];

function clear() {
  urls.forEach(URL.revokeObjectURL); urls = [];
  $('out').replaceChildren(); $('status').textContent = '';
}
function setup() {
  const t = $('tool').value;
  clear(); $('files').value = '';
  $('files').accept = t === 'subs' ? '.srt,.vtt' : IMAGE_TOOLS.includes(t) ? 'image/*' : 'application/pdf';
  $('files').multiple = !ONE_FILE.includes(t);
  document.querySelectorAll('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === t));
  $('hint').hidden = t !== 'compress';
  $('pagesBox').hidden = !ASK[t]; $('pagesLabel').textContent = ASK[t] || ''; $('pages').value = ''; $('imageBox').hidden = t !== 'image';
}
function offer(data, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type })); urls.push(a.href);
  a.download = name; a.textContent = 'Save ' + name; $('out').append(a);
}
async function redraw(file, type, longest, turn, mark) {
  const bmp = await createImageBitmap(file);
  const k = longest ? Math.min(1, longest / Math.max(bmp.width, bmp.height)) : 1;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext('2d');
  if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
  if (turn) {
    const w = c.width, h = c.height; c.width = h; c.height = w;
    if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, h, w); }
    g.translate(h, 0); g.rotate(Math.PI / 2); g.drawImage(bmp, 0, 0, w, h);
  } else g.drawImage(bmp, 0, 0, c.width, c.height);
  if (mark) {
    g.font = `bold ${Math.round(c.width / 18)}px sans-serif`; g.textAlign = 'right';
    g.lineWidth = Math.max(2, c.width / 400); g.strokeStyle = 'rgba(0,0,0,.6)'; g.fillStyle = 'rgba(255,255,255,.8)';
    g.strokeText(mark, c.width * 0.97, c.height * 0.96); g.fillText(mark, c.width * 0.97, c.height * 0.96);
  }
  bmp.close();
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
  const text = $('pages').value.trim();
  if (ASK[t] && !text) throw new Error('Fill in: ' + ASK[t]);
  if (t === 'crop' && !(+text >= 1 && +text <= 40)) throw new Error('Enter a number from 1 to 40.');
  if (t === 'pdf2img') return toImages(files[0]);
  if (t === 'compress') return compress(files[0]);
  if (t === 'subs') {
    for (const f of files) {
      const src = (await f.text()).replace(/^\uFEFF/, '').replace(/\r/g, '');
      const vtt = src.startsWith('WEBVTT');
      const made = vtt
        ? src.split(/\n{2,}/).filter((b) => b.includes('-->')).map((b, i) => {
            const lines = b.split('\n'), at = lines.findIndex((l) => l.includes('-->'));
            const times = lines[at].split('-->').map((x) => {
              const v = x.trim().split(' ')[0].replace('.', ',');
              return v.split(':').length < 3 ? '00:' + v : v;
            });
            return [i + 1, times.join(' --> '), ...lines.slice(at + 1)].join('\n');
          }).join('\n\n') + '\n'
        : 'WEBVTT\n\n' + src.replace(/(\d\d:\d\d:\d\d),(\d{3})/g, '$1.$2');
      offer(made, f.name.replace(/\.[^.]*$/, '') + (vtt ? '.srt' : '.vtt'), 'text/plain');
    }
    return;
  }
  if (t === 'imgcrop') {
    const [w, h] = text.split(':').map(Number);
    if (!(w > 0 && h > 0)) throw new Error('Enter a shape like 1:1 or 16:9.');
    for (const f of files) {
      const bmp = await createImageBitmap(f);
      const cw = Math.min(bmp.width, Math.round(bmp.height * w / h)), ch = Math.min(bmp.height, Math.round(bmp.width * h / w));
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      c.getContext('2d').drawImage(bmp, (bmp.width - cw) / 2, (bmp.height - ch) / 2, cw, ch, 0, 0, cw, ch); bmp.close();
      const png = f.type === 'image/png', type = png ? 'image/png' : 'image/jpeg';
      offer(await new Promise((done) => c.toBlob(done, type, 0.9)), f.name.replace(/\.[^.]*$/, '') + '-crop.' + (png ? 'png' : 'jpg'), type);
    }
    return;
  }
  if (['image', 'imgrotate', 'imgmark'].includes(t)) {
    for (const f of files) {
      const ext = t === 'image' ? $('format').value : f.type === 'image/png' ? 'png' : 'jpeg';
      const { blob } = await redraw(f, 'image/' + ext, t === 'image' ? +$('size').value : 0, t === 'imgrotate', t === 'imgmark' ? text : '');
      // Browsers that cannot write a format hand back PNG, so name the file by what was made.
      offer(blob, f.name.replace(/\.[^.]*$/, '') + '-new.' + blob.type.split('/')[1].replace('jpeg', 'jpg'), blob.type);
    }
    return;
  }
  const { PDFDocument, StandardFonts, degrees, rgb } = PDFLib;
  const out = await PDFDocument.create();
  const font = await out.embedFont(StandardFonts.Helvetica);
  for (const f of files) {
    if (t === 'img2pdf') {
      const { blob, width, height } = await redraw(f, 'image/jpeg', 2400);
      const img = await out.embedJpg(await blob.arrayBuffer());
      out.addPage([width, height]).drawImage(img, { x: 0, y: 0, width, height });
    } else {
      const src = await PDFDocument.load(await f.arrayBuffer());
      const all = src.getPageIndices();
      let wanted = ['pages', 'delete', 'reorder'].includes(t) ? parsePages(text, all.length) : all;
      if (t === 'delete') wanted = all.filter((i) => !wanted.includes(i));
      if (t === 'reorder' && (wanted.length !== all.length || new Set(wanted).size !== all.length))
        throw new Error(`List all ${all.length} pages once each.`);
      if (!wanted.length) throw new Error('At least one page must remain.');
      for (const page of await out.copyPages(src, wanted)) {
        if (t === 'rotate') page.setRotation(degrees((page.getRotation().angle + 90) % 360));
        out.addPage(page);
        const box = page.getCropBox();
        if (t === 'crop') {
          const dx = box.width * text / 100, dy = box.height * text / 100;
          page.setCropBox(box.x + dx, box.y + dy, box.width - 2 * dx, box.height - 2 * dy);
        }
        if (t === 'number') page.drawText(String(out.getPageCount()), { x: box.x + box.width / 2 - 4, y: box.y + 18, size: 11, font });
        if (t === 'watermark') {
          const size = Math.min(60, box.width / Math.max(4, text.length) * 1.6);
          page.drawText(text, { x: box.x + box.width * 0.15, y: box.y + box.height * 0.3, size, font, rotate: degrees(45), color: rgb(0.5, 0.5, 0.5), opacity: 0.4 });
        }
      }
    }
  }
  offer(await out.save(), { img2pdf: 'images.pdf', merge: 'merged.pdf' }[t] || t + '.pdf', 'application/pdf');
}
async function compress(file) {
  const pdfjs = await import('./pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs';
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  if (doc.numPages > 30) throw new Error('Use a PDF with 30 pages or fewer.');
  const out = await PDFLib.PDFDocument.create();
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), size = page.getViewport({ scale: 1 }), view = page.getViewport({ scale: 1.3 });
    const c = document.createElement('canvas'); c.width = view.width; c.height = view.height;
    await page.render({ canvasContext: c.getContext('2d'), viewport: view }).promise;
    const blob = await new Promise((done) => c.toBlob(done, 'image/jpeg', 0.6));
    const img = await out.embedJpg(await blob.arrayBuffer());
    out.addPage([size.width, size.height]).drawImage(img, { x: 0, y: 0, width: size.width, height: size.height });
  }
  const data = await out.save();
  if (data.length >= file.size) throw new Error('This PDF is already small; compressing would make it bigger.');
  offer(data, 'compressed.pdf', 'application/pdf');
}
async function toImages(file) {
  const pdfjs = await import('./pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs';
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  if (doc.numPages > 30) throw new Error('Use a PDF with 30 pages or fewer.');
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), view = page.getViewport({ scale: 2 });
    const c = document.createElement('canvas'); c.width = view.width; c.height = view.height;
    await page.render({ canvasContext: c.getContext('2d'), viewport: view }).promise;
    offer(await new Promise((done) => c.toBlob(done, 'image/jpeg', 0.9)), `page-${n}.jpg`, 'image/jpeg');
  }
}
$('tool').onchange = setup;
// Each tool is its own screen, kept in the address so the phone's Back button works.
function show() {
  const t = location.hash.slice(1), known = [...$('tool').options].some((o) => o.value === t);
  document.body.classList.toggle('open', known);
  $('back').hidden = !known;
  if (known) {
    $('tool').value = t; setup();
    $('title').textContent = $('tool').selectedOptions[0].text; $('sub').textContent = 'MediaContentHub';
  } else { $('title').innerHTML = 'Media<span>ContentHub</span>'; $('sub').textContent = 'by ParidhiSec Technologies'; }
  scrollTo(0, 0);
}
function tab(name) {
  document.querySelectorAll('[data-tool]').forEach((b) => { b.hidden = name !== 'all' && b.dataset.group !== name; });
  document.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === name));
}
document.querySelectorAll('[data-tool]').forEach((b) => { b.onclick = () => { location.hash = b.dataset.tool; }; });
document.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => tab(b.dataset.tab); });
$('back').onclick = () => { location.hash = ''; };
window.addEventListener('hashchange', show);
tab('all');
$('go').onclick = async () => {
  $('go').disabled = true;
  try { const job = run(); $('status').textContent = 'Working…'; await job; $('status').textContent = 'Ready.'; }
  catch (e) { $('status').textContent = /encrypt|password/i.test(e.message) ? 'Password-protected PDFs are not supported.' : /WinAnsi/.test(e.message) ? 'Use English letters and numbers for PDF watermarks.' : e.message; }
  $('go').disabled = false;
};
setup();
show();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
