// Only registered paper IDs can resolve to local PDF files or offline scripts.
const papers = {
  "knowledge-conflict": "Effective Knowledge Conflict Detection via Joint Agentic Optimization",
  "tool-use": "Optimizing Agent Tool-Use via Trajectory-based Insight Evolution",
  "llm-pricing": "Pricing Online LLM Services with Data-Calibrated Stackelberg Routing Game",
  "aggregation": "Benchmarking Aggregation Queries over Unstructured Text",
  "casugc": "CasUGC: Aligning User-Generated Comment Evolution with Cascade Dynamics for Popularity Prediction",
  "urban": "Urban Region Pre-training and Prompting: A Graph-based Approach",
  "im-poi": "IM-POI: Bridging ID and Multi-modal Gaps in Next POI Recommendation",
  "riding-the-wave": "Riding the Wave: Multi-Scale Spatial-Temporal Graph Learning for Highway Traffic Flow Prediction Under Overload Scenarios",
  "graph-cleaning": "Rule-Based Graph Cleaning with GPUs on a Single Machine",
  "ger-llm": "GER-LLM: Efficient and Effective Geospatial Entity Resolution with Large Language Model",
  "space": "Give the Long-tail More SPACE: Promoting Provider Fairness in Next POI Recommendation",
  "crime": "Event-Centric Framework for Crime Hotspot Prediction"
};

const params = new URLSearchParams(location.search);
const paper = params.get('paper');
const offline = location.protocol === 'file:';
const local = params.get('local') === '1';
const en = params.get('lang') === 'en';
const t = (zh, english) => en ? english : zh;
const $ = id => document.getElementById(id);
document.documentElement.lang = t('zh-CN', 'en');
const reader = $('reader');
const container = $('container');
const pageNumber = $('pageNumber');
const sidebar = $('sidebar');
const query = $('query');

function label(id, text) {
  const el = $(id);
  el.setAttribute('aria-label', text);
  if (el.matches('button, a')) el.title = text;
}
const labels = {
  toolbar: t('PDF 工具栏', 'PDF controls'), container: t('论文正文', 'Paper'),
  thumbnails: t('切换缩略图', 'Toggle thumbnails'), sidebar: t('页面缩略图', 'Page thumbnails'),
  previous: t('上一页', 'Previous page'), next: t('下一页', 'Next page'),
  pageNumber: t('页码', 'Page number'), less: t('缩小', 'Zoom out'), more: t('放大', 'Zoom in'),
  fit: t('适应宽度', 'Fit to width'), rotate: t('顺时针旋转 90°', 'Rotate 90°'),
  options: t('缩放和旋转', 'Zoom and rotate'), search: t('搜索文档', 'Search document'),
  download: t('下载 PDF', 'Download PDF'), fullscreen: t('全屏', 'Fullscreen'),
  query: t('在文档中查找', 'Find in document'), prevMatch: t('上一处', 'Previous match'),
  nextMatch: t('下一处', 'Next match'), closeSearch: t('关闭搜索', 'Close search')
};
for (const [id, text] of Object.entries(labels)) label(id, text);
query.placeholder = labels.query + '…';
$('find').textContent = t('查找', 'Find');
$('message').textContent = t('正在加载 PDF…', 'Loading PDF…');

function setDocumentInfo(title, href, filename) {
  const versions = {
    'im-poi': t('作者稿', 'Author manuscript'), 'llm-pricing': t('预印本', 'Preprint'),
    crime: t('预印本', 'Preprint'), urban: t('作者版本', 'Author version')
  };
  document.title = [title, !local && versions[paper], 'LUCK'].filter(Boolean).join(' · ');
  reader.setAttribute('aria-label', title);
  $('download').href = $('original').href = href;
  $('download').download = filename;
  $('download').removeAttribute('aria-disabled');
}

// The opener may be waiting to resume image loading. Signal only once,
// never for a dropped file, and never pass document contents between tabs.
let notified = false;
function notifyList() {
  if (notified || local || offline || !Object.hasOwn(papers, paper)) return;
  notified = true;
  try {
    const channel = new BroadcastChannel('luck-reader-' + paper);
    channel.postMessage('ready');
    channel.close();
  } catch { /* The listing also resumes on focus or timeout. */ }
}

function showError(error) {
  notifyList();
  console.error(error);
  $('status').hidden = false;
  $('message').textContent = local && !$('download').href
    ? t('请返回论文列表，重新拖入本地 PDF。', 'Return to the paper list and drop the file again.')
    : t('无法读取这篇论文。', 'This paper could not be loaded.');
  const fallback = $('original');
  fallback.textContent = fallback.href ? t('打开 PDF 原文件', 'Open original PDF') : t('返回论文列表', 'Back to papers');
  if (!fallback.href) fallback.href = '../../index.html#results-paper';
  fallback.hidden = false;
}

// A local drop is passed once, directly from the originating tab. Never put file data in the URL.
function receiveFile() {
  return new Promise((resolve, reject) => {
    const source = window.opener;
    if (!source) return reject(new Error('Missing source tab'));
    function finish() {
      window.removeEventListener('message', receive);
      clearTimeout(timer);
      window.opener = null;
    }
    function receive(event) {
      if (event.source !== source || (offline ? !['null', 'file://'].includes(event.origin) : event.origin !== location.origin)) return;
      if (event.data?.type !== 'luck-pdf' || !(event.data.file instanceof File)) return;
      finish();
      resolve(event.data.file);
    }
    const timer = setTimeout(() => {
      finish();
      reject(new Error('Local file was not received'));
    }, 15000);
    window.addEventListener('message', receive);
    source.postMessage('luck-reader-ready', offline ? '*' : location.origin);
  });
}

// The ZIP includes classic scripts because file: pages cannot fetch sibling PDFs or modules.
function loadOfflineScript(path) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'offline/' + path + '.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Missing offline file: ' + path));
    document.head.append(script);
  });
}

function decode(encoded) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(encoded);
  return Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
}

// PDFViewer itself constructs a ResizeObserver. Keep older embedded browsers
// usable on resize and toolbar changes without modifying the vendored viewer.
if (!window.ResizeObserver) {
  window.ResizeObserver = class {
    constructor(notify) {
      this.report = () => {
        const target = this.target;
        if (target) notify([{target, borderBoxSize: [{blockSize: target.offsetHeight}]}]);
      };
    }
    observe(target) {
      this.target = target;
      window.addEventListener('resize', this.report);
      document.addEventListener('fullscreenchange', this.report);
      reader.addEventListener('click', this.report);
      requestAnimationFrame(this.report);
    }
    disconnect() {
      this.target = null;
      window.removeEventListener('resize', this.report);
      document.removeEventListener('fullscreenchange', this.report);
      reader.removeEventListener('click', this.report);
    }
  };
}

// PDF.js has no rejection callback for a failed range. A single full-file
// fallback can feed every outstanding read without resetting the viewer.
function paperTransport(pdfjs, session, url, fail) {
  const controller = new AbortController();
  let full;
  async function original() {
    const response = await fetch(url, {signal: controller.signal});
    if (response.status !== 200) throw new Error('PDF download failed');
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length !== session.length) throw new Error('PDF length changed');
    return bytes;
  }
  class PaperTransport extends pdfjs.PDFDataRangeTransport {
    async requestDataRange(begin, end) {
      try {
        let bytes;
        if (!full) {
          try {
            bytes = await session.read(begin, end);
          } catch {
            if (controller.signal.aborted) return;
            full ??= original();
          }
        }
        // The worker takes ownership of each buffer sent to onDataRange.
        bytes ??= (await full).slice(begin, end);
        if (!controller.signal.aborted) this.onDataRange(begin, bytes);
      } catch (error) {
        if (!controller.signal.aborted) {
          this.abort();
          fail(error);
        }
      }
    }
    abort() {
      if (controller.signal.aborted) return;
      controller.abort();
      session.close();
    }
  }
  return new PaperTransport(session.length, session.initialData, true);
}

async function loadDocument() {
  if (!local && !Object.hasOwn(papers, paper)) throw new Error('Unknown paper ID');
  const source = {};
  let opening;
  if (local) {
    const file = await receiveFile();
    const href = URL.createObjectURL(file.slice(0, file.size, 'application/pdf'));
    setDocumentInfo(file.name, href, file.name);
    source.data = new Uint8Array(await file.arrayBuffer());
  } else {
    const filename = paper + '.pdf';
    const href = '../papers/pdf/' + filename;
    setDocumentInfo(papers[paper], href, filename);
    if (offline) {
      await loadOfflineScript('papers/' + paper);
      source.data = decode(window.offlinePaper);
      delete window.offlinePaper;
    } else {
      source.url = href;
      // Fetch the first ranges while PDF.js and the worker are downloading.
      // If this path is unavailable PDF.js handles the original URL itself.
      opening = window.luckContent?.openPaper(paper).catch(() => null);
      source.disableStream = true;
      source.disableAutoFetch = true;
    }
  }

  let core = '../pdfjs/build/pdf.min.mjs?v=522ad2c83bc8a001';
  let worker = '../pdfjs/build/pdf.worker.min.mjs?v=b4c8353ded0d88d2';
  let ui = '../pdfjs/web/pdf_viewer.mjs?v=ea80bb58e03d4065';
  if (offline) {
    await loadOfflineScript('pdfjs');
    const files = window.offlineReader;
    const moduleUrl = name => URL.createObjectURL(new Blob([decode(files[name])], {type: 'text/javascript'}));
    core = moduleUrl('pdf.min.mjs');
    worker = moduleUrl('pdf.worker.min.mjs');
    ui = moduleUrl('pdf_viewer.mjs');
    source.BinaryDataFactory = class {
      async fetch({filename}) { return decode(files[filename]); }
    };
  } else {
    source.standardFontDataUrl = '../pdfjs/standard_fonts/';
    source.wasmUrl = '../pdfjs/wasm/';
    source.iccUrl = '../pdfjs/iccs/';
  }
  const pdfjs = await import(core);
  // Local files have opaque origins. Use PDF.js's in-page worker on those pages.
  if (offline) await import(worker);
  else pdfjs.GlobalWorkerOptions.workerSrc = new URL(worker, import.meta.url).href;
  const session = await opening;
  if (session?.data) {
    source.data = session.data;
  } else if (session) {
    // Own the worker so a failed full-file fallback can terminate an
    // outstanding request even though PDFDataRangeTransport cannot reject it.
    source.worker = pdfjs.PDFWorker.create();
    source.rangeChunkSize = session.rangeChunkSize;
    source.range = paperTransport(pdfjs, session, source.url, error => {
      source.worker.destroy();
      showError(error);
    });
  }
  // The UI reads the initialized core. Its evaluation can overlap worker startup
  // and PDF.js's own streaming/range requests for the document.
  const loading = pdfjs.getDocument(source);
  const [doc, components] = await Promise.all([loading.promise, import(ui)]).catch(error => {
    loading.destroy().catch(() => {}).finally(() => source.worker?.destroy());
    throw error;
  });
  const {EventBus, PDFViewer, PDFLinkService, PDFFindController, FindState, LinkTarget} = components;
  const eventBus = new EventBus();
  const linkService = new PDFLinkService({eventBus, externalLinkTarget: LinkTarget.BLANK});
  const findController = new PDFFindController({eventBus, linkService});
  const viewer = new PDFViewer({
    container, eventBus, linkService, findController, removePageBorders: true,
    annotationMode: pdfjs.AnnotationMode.ENABLE, imageResourcesPath: '../pdfjs/web/images/'
  });
  linkService.setViewer(viewer);
  setupToolbar(viewer, eventBus);
  setupThumbnails(viewer, eventBus, doc);
  setupSearch(eventBus, FindState);
  eventBus.on('pagerendered', event => {
    if (event.error) return showError(event.error);
    if ($('original').hidden) $('status').hidden = true;
    notifyList();
  });
  linkService.setDocument(doc);
  viewer.setDocument(doc);
}

function setOptions(show) {
  $('options').setAttribute('aria-expanded', String(show));
}

// The reader already fills the window. Only offer native fullscreen when available.
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement === reader) await document.exitFullscreen();
    else await reader.requestFullscreen();
  } catch {
    // Embedded browsers may expose the API but disallow entering fullscreen.
    if (!document.fullscreenElement) $('fullscreen').hidden = true;
  }
}
$('fullscreen').hidden = !document.fullscreenEnabled || !reader.requestFullscreen;
$('fullscreen').onclick = toggleFullscreen;
document.addEventListener('fullscreenchange', () => {
  label('fullscreen', document.fullscreenElement === reader ? t('退出全屏', 'Exit fullscreen') : labels.fullscreen);
});

function setupToolbar(viewer, bus) {
  function syncPage(number) {
    pageNumber.value = number;
    $('previous').disabled = number <= 1;
    $('next').disabled = number >= viewer.pagesCount;
  }
  const fit = () => { viewer.currentScaleValue = 'page-width'; };
  const zoom = factor => {
    viewer.currentScale = Math.min(5, Math.max(.1, viewer.currentScale * factor));
  };
  bus.on('pagechanging', e => syncPage(e.pageNumber));
  bus.on('scalechanging', ({scale, presetValue}) => {
    $('percentage').textContent = Math.round(scale * 100) + '%';
    $('fit').setAttribute('aria-pressed', String(presetValue === 'page-width'));
    $('less').disabled = scale <= .1;
    $('more').disabled = scale >= 5;
  });
  bus.on('pagesinit', () => {
    pageNumber.max = viewer.pagesCount;
    $('pages').textContent = '/ ' + viewer.pagesCount;
    document.querySelectorAll('#toolbar [disabled]').forEach(el => { el.disabled = false; });
    syncPage(1);
    fit();
    container.scrollTop = 0;
  });
  $('previous').onclick = () => viewer.previousPage();
  $('next').onclick = () => viewer.nextPage();
  $('less').onclick = () => zoom(1 / 1.25);
  $('more').onclick = () => zoom(1.25);
  $('fit').onclick = fit;
  $('rotate').onclick = () => {
    const page = viewer.currentPageNumber;
    viewer.pagesRotation += 90;
    viewer.currentPageNumber = page;
  };
  pageNumber.onchange = () => {
    if (pageNumber.value && pageNumber.validity.valid) viewer.currentPageNumber = pageNumber.valueAsNumber;
    syncPage(viewer.currentPageNumber);
  };
  pageNumber.onkeydown = event => {
    if (event.key === 'Enter') pageNumber.blur();
  };
  $('options').onclick = () => {
    const open = $('options').getAttribute('aria-expanded') !== 'true';
    setOptions(open);
    if (open) $('zoomControls').querySelector('button:enabled').focus();
  };
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('#options, #zoomControls')) setOptions(false);
  });
  document.addEventListener('focusin', e => {
    if (!e.target.closest('#options, #zoomControls')) setOptions(false);
  });
  let lastWidth = container.clientWidth;
  new ResizeObserver(() => {
    if (lastWidth === container.clientWidth) return;
    lastWidth = container.clientWidth;
    if (viewer.currentScaleValue === 'page-width') fit();
  }).observe(container);
}

function setupSearch(bus, FindState) {
  const bar = $('findBar');
  const toggle = $('search');
  const matches = $('matches');
  let lastQuery = '';
  function show(open) {
    bar.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      query.focus();
      query.select();
    } else {
      bus.dispatch('findbarclose', {source: bar});
      toggle.focus();
    }
  }
  function find(previous = false) {
    const value = query.value.trim();
    if (!value) return;
    lastQuery = value;
    bus.dispatch('find', {
      source: bar, type: 'again', query: value, findPrevious: previous, highlightAll: true,
      caseSensitive: false, entireWord: false, matchDiacritics: false
    });
  }
  function update({state, matchesCount}) {
    if (bar.hidden || query.value.trim() !== lastQuery) return;
    const {current, total} = matchesCount;
    const pending = state === FindState.PENDING;
    matches.textContent = pending ? '…' : total ? current + '/' + total : '0/0';
    $('prevMatch').disabled = $('nextMatch').disabled = !total || pending;
  }
  bus.on('updatefindmatchescount', update);
  bus.on('updatefindcontrolstate', update);
  toggle.onclick = () => show(bar.hidden);
  $('closeSearch').onclick = () => show(false);
  $('prevMatch').onclick = () => find(true);
  $('nextMatch').onclick = () => find();
  query.oninput = () => {
    matches.textContent = '';
    $('prevMatch').disabled = $('nextMatch').disabled = true;
    if (!query.value.trim()) bus.dispatch('findbarclose', {source: bar});
  };
  query.onkeydown = e => {
    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      find(true);
    }
  };
  bar.onsubmit = e => { e.preventDefault(); find(); };
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && !toggle.disabled) {
      e.preventDefault();
      show(true);
    } else if (e.key === 'Escape') {
      if ($('options').getAttribute('aria-expanded') === 'true') {
        setOptions(false);
        $('options').focus();
      } else if (!bar.hidden) show(false);
      else if (document.fullscreenElement === reader) toggleFullscreen();
      else if (!sidebar.hidden) $('thumbnails').click();
    }
  });
}

// Render only visible thumbnails and their immediate neighbours.
function setupThumbnails(viewer, bus, doc) {
  const toggle = $('thumbnails');
  const narrow = matchMedia('(max-width:760px), (max-height:560px)');
  const jobs = new Map();
  const margin = 160;
  let running = 0, frame = 0;

  function release(button, job) {
    jobs.delete(button);
    job.render?.cancel();
    if (job.canvas) {
      job.canvas.remove();
      job.canvas.width = job.canvas.height = 0;
    }
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const [button, job] of jobs) release(button, job);
  }

  async function renderThumbnail(button, job) {
    try {
      const page = await doc.getPage(Number(button.dataset.page));
      // A pending getPage cannot be cancelled, and the same button can re-enter.
      if (jobs.get(button) !== job) return;
      const rotation = (page.rotate + viewer.pagesRotation) % 360;
      const width = page.getViewport({scale: 1, rotation}).width;
      const viewport = page.getViewport({scale: 208 / width, rotation});
      const canvas = document.createElement('canvas');
      job.canvas = canvas;
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      job.render = page.render({canvas, viewport});
      await job.render.promise;
      if (jobs.get(button) === job) button.firstElementChild.append(canvas);
    } catch {
      // Cancelled or failed previews keep their numbered jump buttons.
      if (jobs.get(button) === job) release(button, job);
    } finally {
      job.render = null;
      running--;
      pump();
    }
  }

  function pump() {
    for (const [button, job] of jobs) {
      if (running >= 2) break;
      if (job.started) continue;
      job.started = true;
      running++;
      renderThumbnail(button, job);
    }
  }

  // Use the sidebar's own scroll position so missing observer callbacks cannot
  // strand a page. Binary search avoids measuring every page of a long PDF.
  function refresh() {
    frame = 0;
    if (sidebar.hidden) return;
    const buttons = sidebar.children;
    const top = sidebar.scrollTop - margin;
    const bottom = sidebar.scrollTop + sidebar.clientHeight + margin;
    let first = 0, end = buttons.length;
    while (first < end) {
      const mid = (first + end) >>> 1;
      const button = buttons[mid];
      if (button.offsetTop + button.offsetHeight < top) first = mid + 1;
      else end = mid;
    }
    while (end < buttons.length && buttons[end].offsetTop <= bottom) end++;
    for (const [button, job] of jobs) {
      if (job.index < first || job.index >= end) release(button, job);
    }
    for (let index = first; index < end; index++) {
      const button = buttons[index];
      if (!jobs.has(button)) jobs.set(button, {index});
    }
    pump();
  }

  function schedule() {
    if (!frame && !sidebar.hidden) frame = requestAnimationFrame(refresh);
  }
  sidebar.addEventListener('scroll', schedule, {passive: true});
  new ResizeObserver(schedule).observe(sidebar);

  function selectPage(number) {
    if (sidebar.hidden) return;
    sidebar.querySelector('[aria-current]')?.removeAttribute('aria-current');
    const current = sidebar.children[number - 1];
    current.setAttribute('aria-current', 'page');
    current.scrollIntoView({block: 'nearest'});
    schedule();
  }
  function populate() {
    if (sidebar.hidden || sidebar.childElementCount) return;
    const fragment = document.createDocumentFragment();
    for (let i = 1; i <= doc.numPages; i++) {
      const button = document.createElement('button');
      button.dataset.page = i;
      button.setAttribute('aria-label', t('第 ' + i + ' 页', 'Page ' + i));
      const slot = document.createElement('span');
      slot.className = 'thumbnail';
      const {width, height} = viewer.getPageView(i - 1).viewport;
      slot.style.aspectRatio = width + ' / ' + height;
      button.append(slot, String(i));
      fragment.append(button);
    }
    sidebar.append(fragment);
  }
  function show(open) {
    sidebar.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (!open) return reset();
    populate();
    selectPage(viewer.currentPageNumber);
  }
  toggle.onclick = () => show(sidebar.hidden);
  sidebar.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    viewer.currentPageNumber = Number(button.dataset.page);
    if (narrow.matches) {
      show(false);
      container.focus({preventScroll: true});
    }
  };
  container.addEventListener('pointerdown', () => {
    if (narrow.matches && !sidebar.hidden) show(false);
  });
  bus.on('pagechanging', e => selectPage(e.pageNumber));
  bus.on('rotationchanging', e => {
    reset();
    sidebar.replaceChildren();
    populate();
    selectPage(e.pageNumber);
  });
}

loadDocument().catch(showError);
