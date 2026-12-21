/* ============================================
   LUCK Research Group — Scripts
   多页面切换 · 导航交互 · 成果筛选 · CN/EN i18n
   ============================================ */

// ---------- i18n dictionary (EN) ----------
// 中文以 index.html 为源；切换到 EN 时用下面的值替换 [data-i18n] 元素内容，
// 只在访问时记录该页的中文原文，切回 CN 时完整还原。
// 新增页面条目若带中文标签（如 rs-tag），请同步在此补充键值。
const I18N = {
  en: {
    ...(typeof headerEnglish === 'undefined' ? {} : headerEnglish),
    'doc.title': 'LUCK Research Group | Southeast University',
    'nav.homeSummary': 'Learn about LUCK at Southeast University and read our latest news.',
    'nav.intro': 'About LUCK',
    'news.preview': 'Latest News',
    'nav.newsSummary': 'Browse paper acceptances and awards by year.',
    'news.all': 'All News',
    'news.papers': 'Papers',
    'news.awards': 'Awards',
    'nav.researchSummary': 'Explore our work on agent tool use, graph processing, and urban traffic forecasting.',
    'dirs.dir1.title': 'Data Agents',
    'dirs.dir2.title': 'Big Data Processing',
    'dirs.dir3.title': 'Urban Computing',
    'nav.resultsSummary': 'Browse our publications, projects, and awards.',
    'nav.papers': 'Publications',
    'nav.projects': 'Projects',
    'nav.awards': 'Awards',
    'nav.membersSummary': 'Meet our advisor, students, and alumni. Find out how to join LUCK.',
    'group.advisor': 'Advisor',
    'group.phd': 'PhD Students',
    'group.master': 'Master’s Students',
    'group.alumni': 'Alumni',
    'photo.title': 'Group Photos',
    'nav.join': 'Join Us',
    'nav.admissions': 'Prospective Students',
    'nav.contact': 'Contact',
    'home.lead': 'Led by ',
    'advisor.name': 'Prof. Jiahui Jin',
    'home.focus': ', our group studies data agents, large-scale graph processing, and urban computing.',
    'home.details': 'Learn more about',
    'home.agents': 'How agents handle conflicting evidence, use tools, and manage memory',
    'home.graphs': 'How CPUs and GPUs work together to clean large graphs',
    'home.urban': 'How we model urban regions, forecast traffic, and recommend places',
    'news.viewAll': 'View all news',
    'news.category': 'Filter by category',
    'news.year': 'Filter by year',
    'news.allYears': 'All years',
    'news.empty': 'No news matches these filters.',
    'news.clear': 'Clear filters',
    'dirs.dir1.desc': 'When sources disagree, which evidence should an agent trust? We study how agents verify claims, choose tools, and use past tool calls to make better decisions.',
    'dirs.dir1.topic1': 'Retrieval-augmented generation (RAG)',
    'dirs.dir1.topic2': 'Detecting and resolving conflicts across sources',
    'dirs.dir1.topic3': 'Tool use and memory management',
    'dirs.dir1.topic4': 'Routing and pricing for large language model services',
    'dirs.dir1.caption': 'How conflicting evidence shapes an agent’s answer',
    'dir.original': 'View full-size image',
    'figure.close': 'Close figure',
    'dir.papers': 'Related publications',
    'dirs.dir2.desc': 'When we clean a large graph on a single machine, data moves between disk, main memory, and GPU memory. We study how to schedule these transfers alongside computation to reduce delays. For petabyte-scale datasets, we focus on distributed storage and scheduling.',
    'dirs.dir2.topic1': 'Large-scale graph cleaning',
    'dirs.dir2.topic2': 'CPU–GPU co-processing',
    'dirs.dir2.topic3': 'Optimizing distributed computation and storage',
    'dirs.dir2.topic4': 'Generating data efficiently for traffic simulations',
    'dirs.dir2.caption': 'How the host and GPU share tasks and exchange data during graph cleaning',
    'award.bescLabel': 'Best Student Paper Award',
    'dirs.dir3.desc': 'Can the layout of roads, shops, and homes help us forecast traffic and predict urban events? We align data from travel trajectories, text, and other sources, then use knowledge graphs and spatiotemporal models to study connections between urban regions.',
    'dirs.dir3.topic1': 'Spatiotemporal forecasting and trajectory modeling',
    'dirs.dir3.topic2': 'Learning representations of urban regions',
    'dirs.dir3.topic3': 'Predicting information cascades in social networks',
    'dirs.dir3.topic4': 'Point-of-interest recommendation and place semantics',
    'dirs.dir3.caption': 'Which urban features matter for each prediction task',
    'results.filterLabel': 'Filter by type',
    'pdf.invalid': 'We couldn’t open this file. Drag the original PDF here and try again.',
    'pdf.retry': 'Your browser blocked the new tab. Try opening the PDF again.',
    'filter.paper': 'Publications',
    'filter.project': 'Projects',
    'filter.award': 'Awards',
    'tag.toolUse': 'Tool use',
    'tag.conflict': 'Knowledge conflict detection',
    'tag.textAgg': 'Text aggregation queries',
    'tag.stForecast': 'Spatiotemporal forecasting',
    'tag.cascade': 'Cascade prediction',
    'tag.llmPricing': 'LLM pricing',
    'tag.regionPretrain': 'Urban region pretraining',
    'tag.mmRec': 'Multimodal recommendation',
    'tag.traffic': 'Traffic forecasting',
    'tag.graphClean': 'Graph cleaning',
    'tag.graphCleanSys': 'Graph cleaning systems',
    'tag.geoER': 'Geospatial entity resolution',
    'venue.nsfcGeneral': 'NSFC General Program',
    'status.ongoing': 'Ongoing',
    'proj.graphfm.title': 'Building and Computing with Urban Graph Foundation Models Using Spatiotemporal Prompts',
    'proj.graphfm': 'PI · No. 62572119 · ¥500K · 2026.01–2029.12',
    'venue.mostKeyRd': 'MOST Key R&D Program',
    'proj.dualcarbon.title': 'Integrating Buildings and Cities in Three Dimensions to Achieve Peak Carbon Emissions and Carbon Neutrality',
    'proj.dualcarbon': 'Participant · No. 2023YFC3804100 · 2023.12–2026.12',
    'venue.nsfcKey': 'NSFC Key Program',
    'proj.iot.title': 'Intelligent Sensing and Traceability in the Internet of Things',
    'proj.iot': 'Participant · No. 62232004 · ¥2.94M · 2023.01–2027.12',
    'status.closed': 'Completed',
    'proj.crowdsensing.title': 'Iterative Crowdsensing with Urban Knowledge Graphs and Its Applications',
    'proj.crowdsensing': 'PI · No. 62072099 · ¥570K · 2021.01–2024.12',
    'venue.sti2030': 'S&T Innovation 2030',
    'proj.swarm.title': 'Collaborative Decision-Making and Continuous Control in Swarm Intelligence',
    'proj.swarm': 'Sub-project Leader · No. 2018AAA0101200 · ¥620K · 2019.12–2022.12',
    'venue.nsfcYoung': 'NSFC Young Scientists Fund',
    'proj.subgraph.title': 'Distributed Queries on Large Knowledge Graphs Using Approximate Subgraph Matching',
    'proj.subgraph': 'PI · No. 61702096 · ¥250K · 2018.01–2020.12',
    'venue.provNsf': 'Provincial NSF',
    'proj.provKg.title': 'Distributed Queries on Knowledge Graphs with Hundreds of Millions of Vertices',
    'proj.provKg': 'PI · No. BK20170689 · ¥200K · 2017.07–2020.06',
    'award.february': 'KDD 2025 · February',
    'award.challengeCup': 'Challenge Cup',
    'award.tz2025': '2025 Challenge Cup “Jiebang Guashuai”',
    'award.grandPrize': 'Grand Prize',
    'award.tz2024': '2024 Challenge Cup “Jiebang Guashuai”',
    'award.firstPrize': 'First Prize',
    'award.bescNote': 'Haojia Zhu et al. · BESC 2024',
    'advisor.shortName': 'Jiahui Jin',
    'advisor.role': 'Professor · Vice Dean',
    'advisor.supervisor': 'PhD Supervisor',
    'common.affil': 'School of Computer Science and Engineering, Southeast University',
    'advisor.homepage': 'Personal website',
    'alumni.note': 'Our graduates have joined companies such as Huawei, Tencent, ByteDance, Alibaba, DiDi, Meituan, and Microsoft. Some have continued their studies in Shenzhen, Hong Kong, and elsewhere.',
    'members.full': 'View all group members',
    'join.invitation': 'We welcome inquiries from undergraduates, master’s students, and PhD students. If you’re interested in data agents, big data processing, or urban computing, please contact Prof. Jin.',
    'join.explore': 'Explore our research',
    'join.discussion': 'Life at LUCK',
    'join.support': 'Prof. Jin guides each student’s research, and the group provides equipment and funding. We meet regularly to discuss algorithms and recent papers. We also organize group outings and support students who attend international conferences or enter academic competitions.',
    'join.wechat': 'Official WeChat account'
  }
};

// Use the announcement month when known. Year-only awards follow the dated news for that year.
// For announcements in the same month, keep the editorial order below.
// News copy is always in English. Navigation, filters and the PDF reader follow the site language.
const NEWS = [
  {
    id: 'bai-sigmod-2026-12', date: '2026-12', type: 'paper', venue: 'SIGMOD',
    author: 'Wenchao Bai'
  },
  {
    id: 'tool-use', date: '2026-09', type: 'paper', venue: 'NeurIPS 2026',
    author: 'Hanchen Qiu',
    subject: 'Their paper on how agents use tools',
    title: 'Optimizing Agent Tool-Use via Trajectory-based Insight Evolution'
  },
  {
    id: 'knowledge-conflict', date: '2026-09', type: 'paper', venue: 'NeurIPS 2026',
    author: 'Yi Hong',
    subject: 'Their paper on knowledge conflict detection',
    title: 'Effective Knowledge Conflict Detection via Joint Agentic Optimization'
  },
  {
    id: 'aggregation', date: '2026-09', type: 'paper', venue: 'EMNLP 2026',
    author: 'Haojia Zhu', track: 'Main Conference',
    subject: 'Their AGGBench paper',
    title: 'Benchmarking Aggregation Queries over Unstructured Text'
  },
  {
    id: 'space', date: '2026-07', type: 'paper', venue: 'RecSys 2026',
    author: 'Anran Zhang',
    subject: 'Their paper on provider fairness in place recommendations',
    title: 'Give the Long-tail More SPACE: Promoting Provider Fairness in Next POI Recommendation'
  },
  {
    id: 'casugc', date: '2026-06', type: 'paper', venue: 'IJCAI 2026',
    author: 'Yifan Meng',
    subject: 'Their paper on predicting popularity with CasUGC',
    title: 'CasUGC: Aligning User-Generated Comment Evolution with Cascade Dynamics for Popularity Prediction'
  },
  {
    id: 'spatial-dynamics', date: '2026-05', type: 'paper', venue: 'KDD 2026',
    author: 'Xigang Sun',
    subject: 'Their FCoSD paper on long-term spatiotemporal forecasting',
    title: 'Eliciting Frequency-Conditioned Spatial Dynamics for Long-Term Spatio-Temporal Forecasting',
    url: 'https://dl.acm.org/doi/epdf/10.1145/3770855.3817629'
  },
  {
    id: 'llm-pricing', date: '2026-02', type: 'paper', venue: 'AAAI 2026',
    author: 'Zhendong Guo', format: 'Oral',
    subject: 'Their paper on pricing LLM services',
    title: 'Pricing Online LLM Services with Data-Calibrated Stackelberg Routing Game'
  },
  {
    id: 'im-poi', date: '2025-10', type: 'paper', venue: 'ACM MM 2025',
    author: 'Siyuan Huang',
    award: {
      name: 'Outstanding Paper Award in the Engagement Theme',
      url: 'https://acmmm2025.org/awards/'
    },
    subject: 'IM-POI',
    title: 'IM-POI: Bridging ID and Multi-modal Gaps in Next POI Recommendation'
  },
  {
    id: 'riding-the-wave', date: '2025-08', type: 'paper', venue: 'IJCAI 2025',
    author: 'Xigang Sun',
    subject: 'Their paper on forecasting highway traffic',
    title: 'Riding the Wave: Multi-Scale Spatial-Temporal Graph Learning for Highway Traffic Flow Prediction Under Overload Scenarios'
  },
  {
    id: 'graph-cleaning', date: '2025-06', type: 'paper', venue: 'SIGMOD 2025',
    author: 'Wenchao Bai',
    subject: 'Their paper on using GPUs to clean graphs',
    title: 'Rule-Based Graph Cleaning with GPUs on a Single Machine'
  },
  {
    id: 'miniclean', date: '2025-06', type: 'paper', venue: 'SIGMOD 2025',
    author: 'Wenchao Bai', format: 'Demo',
    subject: 'Their MiniClean demo',
    title: 'MiniClean: A Single-Machine System for Cleaning Big Graphs',
    url: 'https://dl.acm.org/doi/epdf/10.1145/3722212.3725115'
  },
  {
    id: 'ger-llm', date: '2025-05', type: 'paper', venue: 'EMNLP 2025',
    author: 'Haojia Zhu',
    subject: 'Their GER-LLM paper on geospatial entity resolution',
    title: 'GER-LLM: Efficient and Effective Geospatial Entity Resolution with Large Language Model'
  },
  {
    id: 'kdd-reviewer-2025', date: '2025-02', type: 'award', venue: 'KDD 2025',
    reviewer: 'Jiahui Jin', award: {name: 'Outstanding Reviewer'},
    url: 'https://kdd.org/kdd2025/research-track-program-committee/'
  },
  {
    id: 'challenge-cup-2025', date: '2025', type: 'award', venue: '2025 Challenge Cup',
    advisor: 'Jiahui Jin', award: {name: 'the Grand Prize', label: 'Grand Prize'},
    url: 'https://jujuhoo.github.io/awards/'
  },
  {
    id: 'besc', date: '2024-11', type: 'award', venue: 'BESC 2024',
    author: 'Haojia Zhu',
    award: {name: 'Best Student Paper Award'},
    subject: 'Their paper on urban traffic simulation',
    url: 'https://ieeexplore.ieee.org/stamp/stamp.jsp?tp=&arnumber=10780495'
  },
  {
    id: 'challenge-cup-2024', date: '2024', type: 'award', venue: '2024 Challenge Cup',
    advisor: 'Jiahui Jin', award: {name: 'first prize', label: 'First Prize'},
    url: 'https://jujuhoo.github.io/awards/'
  }
].sort((a, b) => b.date.localeCompare(a.date));

document.addEventListener('DOMContentLoaded', () => {
  // A static host can serve this script for an older HTML file's versioned URL.
  // Revalidate that document once. A reload or offline visit keeps its own
  // static navigation if the host still hasn't delivered the matching HTML.
  if (typeof siteView === 'undefined') {
    const navigation = performance.getEntriesByType('navigation')[0];
    if (/^https?:$/.test(location.protocol) && navigation?.type === 'navigate') location.reload();
    return;
  }

  // ---------- DOM refs ----------
  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navLinks = document.getElementById('navLinks');
  const menuItems = Array.from(navLinks.querySelectorAll('.nav-group'), group => ({
    link: group.querySelector('.nav-link'),
    panel: group.querySelector('.nav-panel')
  }));
  const pageRegions = document.querySelectorAll('main, .footer');
  const footerLinks = document.querySelector('.footer-links');
  const compact = window.matchMedia('(max-width: 960px), (hover: none)');
  const newsPage = document.getElementById('page-news');
  // ---------- Navigation ----------
  // Keep large covers sequential. Once they are ready, a small group of
  // previews can overlap request latency without competing with the header.
  const coverOrder = menuItems.map(({link}) => link.dataset.nav);
  const localPage = location.protocol === 'file:';
  const isReady = image => image.complete && image.naturalWidth > 0;
  const failedCovers = new Set();
  // Each display image has one versioned WebP. Research slides and direction
  // pages share the same URLs. Never enqueue the full-size links or PDFs.
  const displayImages = document.querySelectorAll('.page img[loading][srcset]');
  let previews = new Set(Array.from(displayImages, image => image.srcset));
  const prepared = firstScreen.prepared ?? new Set();
  const historyKey = 'luck-recent-pages';
  let previewsOrdered = false, firstPreferred;

  // Only explicit navigation contributes. Never store hashes, queries or paper IDs.
  function recentPages() {
    if (localPage) return [];
    try {
      const history = JSON.parse(localStorage.getItem(historyKey));
      if (Array.isArray(history)) return history.slice(-8).filter(key => coverOrder.includes(key));
    } catch {}
    return [];
  }
  function rememberVisit(key) {
    if (localPage || !coverOrder.includes(key)) return;
    const visits = recentPages().slice(-7);
    visits.push(key);
    try { localStorage.setItem(historyKey, JSON.stringify(visits)); } catch {}
  }
  // Read once after the covers. Ties go to the last page to reach the count.
  function orderPreviews() {
    previewsOrdered = true;
    const counts = new Map();
    let best = 2, favorite;
    for (const key of recentPages()) {
      const count = (counts.get(key) || 0) + 1;
      counts.set(key, count);
      if (count >= best) {
        favorite = key;
        best = count;
      }
    }
    if (!favorite) return;
    const priority = [];
    for (const image of displayImages) {
      if (image.closest('.page').dataset.page === favorite && previews.has(image.srcset)) {
        priority.push(image.srcset);
      }
    }
    if (priority.length) {
      firstPreferred = priority[0];
      previews = new Set([...priority, ...previews]);
    }
  }
  function markPreviewReady(url) {
    if (!url) return;
    previews.delete(url);
    prepared.add(url);
  }
  for (const image of displayImages) {
    if (isReady(image)) markPreviewReady(image.srcset);
  }
  const warming = new Map();
  let intentTimer, leaveTimer, intent, queued = false;
  let readerPause, readerChannel;
  let preparing, readerReady = false;
  let previousY = 0, scrollingDown = true;
  const localPaper = '.paper-link[href^="assets/reader/"]';

  // Keep the small glyph sets as fallback while the full faces are fetched.
  let fontTimer, fontGate;
  function useBodyFonts(reuseMenu = false) {
    clearTimeout(fontTimer);
    if (!reuseMenu) fontGate = null;
    const root = document.documentElement;
    root.classList.toggle('cover-pending', reuseMenu);
    root.classList.replace('intro-fonts', 'body-fonts');
  }
  function scheduleBodyFonts(page, section, first) {
    if (!document.documentElement.classList.contains('intro-fonts')) {
      if (fontGate) useBodyFonts();
      return;
    }
    clearTimeout(fontTimer);
    fontGate = null;
    // The home hero and English news feed fit the small initial glyph sets.
    if (!section && (page.dataset.page === 'home' || page === newsPage)) return;
    waitForPicture(first);
  }
  function waitForPicture(first) {
    if (!first || first.complete) return useBodyFonts();
    fontGate = first;
    // At the deadline make every glyph available, even if the image stalls.
    // Keep watching that cover until it loads, fails or navigation supersedes it.
    fontTimer = setTimeout(() => {
      useBodyFonts(first === activeCover?.image && navLinks.classList.contains('menu-fonts'));
    }, 1500);
  }
  function canLoadImages() {
    return !readerPause && !document.hidden && !navigator.connection?.saveData && (localPage || navigator.onLine);
  }
  function canAnticipate(link) {
    if (localPage || !canLoadImages()) return false;
    // Navigation can advance a cover even on a constrained connection.
    // Full-size originals and PDF ranges still require a stronger connection.
    if (link?.hash) return true;
    const mode = delivery.mode();
    return mode === 'full' || mode === 'next';
  }
  function screenReady() {
    const image = activeCover?.image;
    // Warming a skipped header while scrolling back must not gate visible content.
    return image && (!!pendingCover || isReady(image) || !image.hasAttribute('src') || missingImages.has(image));
  }
  function foregroundPending(page) {
    for (const image of page.querySelectorAll('img[loading][src]')) {
      if (image.complete || image.closest('[hidden]') ||
          image.matches('.research-slide:not(.is-current) img[loading="lazy"]')) continue;
      // A visible slot may still be waiting for the first-screen observer.
      const slot = image.parentElement;
      if (!slot.classList.contains('await-cover') && !prepared.has(image.srcset)) return true;
      const box = slot.getBoundingClientRect();
      if (box.height && box.bottom > 0 && box.top < innerHeight) return true;
    }
    return false;
  }
  function nextPreview(page) {
    if (page.dataset.page === 'home') {
      // Warm the real slide once, so native lazy loading need not request
      // a second copy of a detached image on a cache-disabled connection.
      return document.readyState === 'complete' &&
        page.querySelector('.research-slide.is-current.await-cover > img[loading="lazy"]');
    }
    const pending = [...page.querySelectorAll('.await-cover > img[loading="lazy"]')]
      .filter(image => !image.complete && !image.closest('[hidden]'));
    // At the top of Team, prepare the gallery first once covers are ready.
    if (page.dataset.page === 'members' && !window.scrollY) return pending[0];
    if (!scrollingDown) pending.reverse();
    for (const image of pending) {
      const slot = image.closest('.paper') || image.parentElement;
      const {top, bottom} = slot.getBoundingClientRect();
      if (scrollingDown ? bottom > 0 && top < 2 * innerHeight : bottom > -innerHeight && top < innerHeight) return image;
    }
  }

  function prepareReading(paper) {
    if (!window.luckContent || (preparing && preparing.paper === paper)) return;
    preparing?.controller.abort();
    const controller = new AbortController();
    const job = {paper, controller};
    preparing = job;
    const request = paper ? luckContent.preparePaper(paper, controller.signal) : luckContent.prepareReader(controller.signal);
    request.catch(() => {}).finally(() => {
      if (preparing !== job) return;
      preparing = null;
      if (!paper && !controller.signal.aborted) readerReady = true;
      scheduleQueue();
    });
  }
  // An Image started before window.load can hold that event until the
  // whole background queue drains. A preload starts without delaying it.
  function preloadHint(priority, as) {
    if (localPage || document.readyState === 'complete') return null;
    const hint = document.createElement('link');
    hint.rel = 'preload';
    hint.as = as;
    hint.fetchPriority = priority;
    return hint;
  }
  function scheduleQueue() {
    if (queued || preparing || !canLoadImages()) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (preparing || !canLoadImages()) return;
      const ready = screenReady();
      const y = window.scrollY;
      if (!ready && y < coverBottom) return;
      const page = siteView.page;
      if (foregroundPending(page)) return;
      if (intent) tryIntent();
      if (preparing) return;
      // When the carousel is on screen, its next slide has a deadline.
      // Do not wait for unrelated headers, even if one is already in flight.
      const slide = page.dataset.page === 'home' && home?.nextFigure(ready);
      if (slide) return prioritize(slide, 'low');
      // Once the header is off screen only the visible carousel and the next
      // nearby picture can overlap its transfer. Skip intermediate scroll positions.
      if (scrollTimer && y) return;
      const next = nextPreview(page);
      if (y > 0 && next) return prioritize(next, 'low');
      if (!ready) return;
      for (const job of warming.values()) {
        if (job.kind !== 'preview') return;
      }
      for (const key of coverOrder) {
        if (key === page.dataset.page || failedCovers.has(key) || isReady(campusPhotos.get(key))) continue;
        const hint = 'imageSrcset' in HTMLLinkElement.prototype ? preloadHint('low', 'image') : null;
        const image = campusPhotos.prime(key, 'low', hint);
        if (!image) continue;
        if (image === hint) document.head.append(hint);
        return watchWarmImage(key, image, 'cover');
      }
      if (!previewsOrdered) orderPreviews();
      // The offscreen home slide shares its URL with Research. Warm the actual
      // slide in its queue position, unless scrolling or rotation needs it first.
      if (next && (page.dataset.page !== 'home' || !previews.has(next.srcset))) return prioritize(next, 'low');
      // Leave the real lazy images and their error recovery untouched.
      const mode = delivery.mode();
      const limit = mode === 'visible' ? 1 : mode === 'full' ? 3 : 2;
      for (const url of previews) {
        if (warming.size >= limit) return;
        if (warming.has(url)) continue;
        if (next?.srcset === url) return prioritize(next, 'low');
        warmPreview(url, 'low');
      }
      if (warming.size) return;
      if (!localPage && mode === 'full' && !readerReady && window.luckContent &&
          [...page.querySelectorAll(localPaper)].some(link =>
            !link.closest('[hidden]') && link.getBoundingClientRect().top < 2 * innerHeight)) prepareReading();
    });
  }
  function detachWarmImage(key, cancel = false) {
    const {image, kind, pressed, finish, timer} = warming.get(key);
    clearTimeout(timer);
    warming.delete(key);
    image.removeEventListener('load', finish);
    image.removeEventListener('error', finish);
    if (image instanceof HTMLLinkElement) image.remove();
    else if (cancel && !image.complete && !pressed) {
      if (kind === 'cover') campusPhotos.cancel(key);
      else image.removeAttribute('src');
    }
  }
  function cancelWarmImages(destination) {
    const cover = coverOrder.includes(destination);
    const ready = cover && isReady(campusPhotos.get(destination));
    let canKeep = cover && canLoadImages() && !localPage;
    for (const [key, job] of warming) {
      if (key === destination) {
        // The same image is now in the foreground. Disarm its old timer.
        detachWarmImage(key);
        continue;
      }
      if (destination && key === sectionPhotos.get(destination)) continue;
      if (ready && job.kind === 'preview') continue;
      // Keep at most one previous transfer. Repeated clicks must not
      // restart the grace period or postpone the destination request.
      if (canKeep && job.kind === 'cover' && (ready || campusPhotos.elapsed?.(key) >= 700)) {
        canKeep = false;
        job.image.fetchPriority = 'low';
        if (!ready && !job.timer) {
          // A second tap on the expanded menu item confirms the destination.
          const confirmed = navLinks.classList.contains('mobile-open') && expandedLink?.dataset.nav === destination;
          job.timer = setTimeout(() => {
            if (warming.get(key) !== job) return;
            // If the new screen has finished, this can remain the normal
            // background transfer instead of cancelling and restarting it.
            job.timer = null;
            if (screenReady() && !foregroundPending(siteView.page)) return;
            detachWarmImage(key, true);
            scheduleQueue();
          }, confirmed ? 150 : 550);
        }
        continue;
      }
      detachWarmImage(key, true);
    }
  }
  function stopWarming(destination) {
    clearTimeout(intentTimer);
    clearTimeout(leaveTimer);
    intent = null;
    // Opening the paper in a new tab hides this document. Its pending
    // ranges can still serve the reader, so allow that transfer to finish.
    if (destination || !preparing?.paper || (!document.hidden && !readerPause)) preparing?.controller.abort();
    cancelWarmImages(destination);
  }
  function leaveDestination() {
    clearTimeout(intentTimer);
    intent = null;
    // Covers and previews remain useful even after the pointer has left.
    for (const [key, job] of warming) {
      if (job.kind !== 'original') continue;
      clearTimeout(leaveTimer);
      leaveTimer = setTimeout(() => {
        if (warming.get(key) === job) detachWarmImage(key, true);
        scheduleQueue();
      }, 180);
      return;
    }
    scheduleQueue();
  }
  function watchWarmImage(key, image, kind, pressed = false) {
    function finish(event) {
      detachWarmImage(key);
      if (kind === 'cover' && image instanceof HTMLLinkElement && event.type === 'load') {
        campusPhotos.load(key, 'low');
        return watchWarmImage(key, campusPhotos.get(key), kind);
      }
      if (kind === 'cover') {
        if (!isReady(image)) failedCovers.add(key);
      } else if (kind === 'preview') {
        if (isReady(image)) markPreviewReady(key);
        else previews.delete(key);
        if (event?.type === 'load' || isReady(image)) {
          if (key === firstPreferred && isReady(image)) window.decodeAhead?.(image);
          window.luckContent?.copyPreview?.(image.currentSrc || image.href);
        }
      }
      scheduleQueue();
    }
    warming.set(key, {image, kind, pressed, finish});
    if (image.complete) finish();
    else {
      image.addEventListener('load', finish);
      image.addEventListener('error', finish);
    }
  }
  function warmPreview(url, priority) {
    // Before window.load, an image preload can join a lazy <img> in an
    // inactive page and keep the document open. Warm its HTTP response only.
    const hint = preloadHint(priority, 'fetch');
    if (hint) {
      hint.href = url;
      document.head.append(hint);
      return watchWarmImage(url, hint, 'preview');
    }
    const image = new Image();
    image.fetchPriority = priority;
    image.decoding = 'async';
    image.src = url;
    watchWarmImage(url, image, 'preview');
  }
  function tryIntent() {
    if (!intent || !canAnticipate(intent.link)) return;
    const {link, priority} = intent;
    const early = !screenReady();
    // Only explicit interest in a header may overlap an unfinished first screen.
    if (early && (!link.hash || !coverOrder.includes(readRoute(link.hash).name))) return;
    if (link.hash && priority === 'low' && foregroundPending(siteView.page)) return;
    intent = null;
    if (!link.hash) {
      if (!relevant(link)) return;
      if (link.matches(localPaper)) {
        cancelWarmImages();
        prepareReading(link.closest('[data-paper]').dataset.paper);
      } else {
        preparing?.controller.abort();
        const job = warming.get(link.href);
        if (!job) {
          cancelWarmImages();
          const image = new Image();
          image.fetchPriority = priority;
          image.src = link.href;
          watchWarmImage(link.href, image, 'original', priority === 'high');
        } else if (priority === 'high') {
          job.image.fetchPriority = 'high';
          job.pressed = true;
        }
      }
      return;
    }
    const route = siteView.resolve(link.hash);
    if (!route) return;
    const {page, section, target} = route;
    const key = section ? sectionPhotos.get(target?.id) : page.dataset.page;
    const pending = warming.get(key);
    if (pending) {
      if (priority === 'high') pending.image.fetchPriority = 'high';
      return;
    }
    if (section && (!previews.has(key) || target.querySelector('img')?.currentSrc)) {
      scheduleQueue();
      return;
    }
    if (!section && ((page === siteView.page && key !== pendingCover) || isReady(campusPhotos.get(key)))) {
      scheduleQueue();
      return;
    }
    preparing?.controller.abort();
    // A short hover should not discard a partially downloaded cover.
    if (early || priority === 'high' || warming.size > 1 ||
        [...warming.values()].some(job => job.kind !== 'cover')) {
      cancelWarmImages(section || early ? undefined : key);
    }
    if (section) return warmPreview(key, priority);
    const image = campusPhotos.prime(key, priority);
    if (!image) return scheduleQueue();
    watchWarmImage(key, image, 'cover');
    if (early && priority === 'low' && warming.has(key)) warming.get(key).hover = link;
  }
  function anticipate(link, pressed = false, delay = 350) {
    clearTimeout(intentTimer);
    clearTimeout(leaveTimer);
    intent = null;
    const start = () => {
      if (!canAnticipate(link)) return;
      intent = {link, priority: pressed ? 'high' : 'low'};
      tryIntent();
    };
    if (pressed) start();
    else intentTimer = setTimeout(start, delay);
  }
  function resumeWarming() {
    if (!canLoadImages()) return stopWarming();
    if (intent && !canAnticipate(intent.link)) intent = null;
    for (const [key, job] of warming) {
      if (job.kind === 'original' && !canAnticipate()) detachWarmImage(key, true);
    }
    if (preparing && !preparing.paper && delivery.mode() !== 'full') preparing.controller.abort();
    tryIntent();
    scheduleQueue();
  }

  // The first navigation is not controlled yet. A successful load lets the
  // worker copy the browser's existing response, including detached Images.
  function startCoverCache() {
    if (localPage || !window.isSecureContext || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('./cover-sw.js').then(() => navigator.serviceWorker.ready)
      .then(registration => {
        for (const key of coverOrder) {
          const image = campusPhotos.get(key);
          const remember = () => {
            if (image.currentSrc.includes('?v=')) registration.active?.postMessage({cover: image.currentSrc});
          };
          image.addEventListener('load', remember);
          if (isReady(image)) remember();
        }
      }).catch(() => {}); // Native HTTP caching still works without a worker.
  }
  function coverReady() {
    if (!screenReady()) return;
    const image = activeCover.image;
    if (isReady(image)) delivery.measure(image);
    resumeWarming();
  }
  window.addEventListener('load', () => {
    coverReady();
    startCoverCache();
  }, {once:true});
  document.addEventListener('load', event => {
    if (event.target === fontGate) useBodyFonts();
    if (event.target === activeCover?.image) coverReady();
    else if (event.target.matches?.('.page img[loading]')) {
      markPreviewReady(event.target.srcset);
      if (event.target.fetchPriority === 'low' && !event.target.closest('.research-slide')) window.decodeAhead?.(event.target);
      scheduleQueue();
    }
  }, true);
  // Give the new reader tab the connection. Preserve a matching PDF transfer
  // so the new tab can join it, even when this page becomes hidden.
  function yieldToReader(event) {
    const link = event.target.closest?.(localPaper);
    if (!link || localPage || event.defaultPrevented || event.button > 1) return;
    const paper = link.closest('[data-paper]')?.dataset.paper;
    if (preparing && preparing.paper !== paper) preparing.controller.abort();
    clearReaderPause();
    readerPause = setTimeout(resumePage, 12000);
    // A background tab need not produce a focus or visibility change.
    // Resume as soon as the matching reader reports its first paint.
    try {
      readerChannel = new BroadcastChannel('luck-reader-' + paper);
      readerChannel.onmessage = resumePage;
    } catch { /* Focus and the timeout still work without a channel. */ }
    firstScreen.pause(true);
    stopWarming();
  }
  function clearReaderPause() {
    readerChannel?.close();
    readerChannel = null;
    clearTimeout(readerPause);
    readerPause = null;
  }
  function resumePage() {
    clearReaderPause();
    firstScreen.pause(false);
    if (!document.hidden) resumeWarming();
  }
  document.addEventListener('click', yieldToReader);
  document.addEventListener('auxclick', yieldToReader);
  document.addEventListener('visibilitychange', () => document.hidden ? stopWarming() : resumePage());
  window.addEventListener('focus', () => { if (readerPause) resumePage(); });
  window.addEventListener('online', resumeWarming);
  window.addEventListener('offline', resumeWarming);
  // A single pass after a burst of scroll events covers browsers without scrollend.
  let scrollTimer;
  function finishScroll() {
    clearTimeout(scrollTimer);
    scrollTimer = null;
    scheduleQueue();
  }
  window.addEventListener('scrollend', finishScroll);
  navigator.connection?.addEventListener?.('change', resumeWarming);

  // Ignore quick passes. A deliberate press can start before the click event.
  for (const link of document.querySelectorAll('.nav-link, .nav-options a, .nav-shortcuts a, .footer-links a, .news-link')) {
    link.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch') anticipate(link);
    });
    link.addEventListener('focus', () => {
      if (link.matches(':focus-visible')) anticipate(link);
    });
    link.addEventListener('pointerdown', event => {
      if (event.button === 0 && event.isPrimary && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
        anticipate(link, true);
      }
    });
    const leave = () => {
      clearTimeout(intentTimer);
      if (intent?.link === link) intent = null;
      if (!screenReady()) {
        for (const [key, job] of warming) {
          if (job.hover === link && job.image.fetchPriority === 'low') detachWarmImage(key, true);
        }
      }
      if (!navbar.contains(link)) leaveDestination();
    };
    link.addEventListener('pointerleave', leave);
    link.addEventListener('blur', leave);
    link.addEventListener('pointercancel', () => stopWarming());
  }

  // Delegation includes news items generated after initial page load. A paper
  // title or its card opens the PDF. Only the separate zoom link needs a PNG.
  const contentLink = localPaper + ',.photo-track a,.research-image,.research-figure .figure-original,.figure-zoom';
  for (const type of ['pointerover', 'pointerdown', 'focusin', 'pointerout', 'focusout', 'pointercancel']) {
    document.addEventListener(type, event => {
      const link = event.target.closest?.(contentLink);
      if (!link || link.contains(event.relatedTarget)) return;
      if (type === 'pointerout' || type === 'focusout' || type === 'pointercancel') return leaveDestination();
      if (type === 'pointerover' && event.pointerType === 'touch' ||
          type === 'pointerdown' && (event.button !== 0 || !event.isPrimary) ||
          type === 'focusin' && !link.matches(':focus-visible')) return;
      anticipate(link, type === 'pointerdown', link.matches(localPaper) ? 180 : 120);
    });
  }

  let hoverTimer, expandedLink;
  function showPanel(activeLink) {
    clearTimeout(hoverTimer);
    if (!activeLink && expandedLink) leaveDestination();
    if (activeLink === expandedLink) return;
    // Opening a menu must not release the page's full fonts ahead of its image.
    if (activeLink && language === 'zh') navLinks.classList.add('menu-fonts');
    expandedLink = activeLink;
    menuItems.forEach(({link, panel}) => {
      const expanded = link === activeLink;
      setAttr(link, 'aria-expanded', expanded);
      if (panel.inert !== !expanded) panel.inert = !expanded;
    });
  }

  function updateToggleLabel() {
    const en = document.documentElement.lang === 'en';
    const open = navLinks.classList.contains('mobile-open');
    setAttr(navToggle, 'aria-label', open
      ? (en ? 'Close menu' : '关闭导航') : (en ? 'Open menu' : '打开导航'));
  }

  function setMobileOpen(open) {
    setAttr(navToggle, 'aria-expanded', open);
    navLinks.classList.toggle('mobile-open', open);
    const inert = compact.matches && !open;
    if (navLinks.inert !== inert) navLinks.inert = inert;
    pageRegions.forEach(region => { if (region.inert !== open) region.inert = open; });
    if (open) {
      navLinks.classList.add('menu-fonts');
      navLinks.scrollTop = 0;
      thumb.classList.remove('scrolling');
    }
    updateToggleLabel();
  }

  function closeNavigation() {
    showPanel(null);
    setMobileOpen(false);
  }

  menuItems.forEach(({link, panel}) => {
    function previewPanel(event) {
      if (event.pointerType === 'touch' || navLinks.inert || !panel.inert) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => showPanel(link), 90);
    }
    link.addEventListener('pointerenter', previewPanel);
    link.addEventListener('pointermove', event => {
      // Defer switching rows while the pointer travels diagonally to the left column.
      if (compact.matches && event.movementX < 0) previewPanel(event);
    });
    link.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
    link.addEventListener('focus', () => {
      if (link.matches(':focus-visible')) showPanel(link);
    });
    link.addEventListener('keydown', event => {
      if (event.key !== (compact.matches ? 'ArrowLeft' : 'ArrowDown')) return;
      event.preventDefault();
      showPanel(link);
      panel.querySelector('a').focus();
    });
    panel.addEventListener('keydown', event => {
      if (!compact.matches || event.key !== 'ArrowRight') return;
      event.preventDefault();
      link.focus();
    });
  });

  navbar.addEventListener('pointerleave', () => {
    if (!compact.matches && !navLinks.querySelector('.nav-options :focus-visible')) showPanel(null);
  });
  navToggle.addEventListener('click', event => {
    if (navLinks.classList.contains('mobile-open')) return closeNavigation();
    setMobileOpen(true);
    if (event.detail === 0) menuItems[0].link.focus();
  });
  document.addEventListener('pointerdown', event => {
    if (!compact.matches && !navbar.contains(event.target)) showPanel(null);
  });
  document.addEventListener('focusin', event => {
    if (!compact.matches && !navLinks.contains(event.target)) showPanel(null);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (navLinks.classList.contains('mobile-open')) navToggle.focus();
    else if (navLinks.contains(document.activeElement)) {
      navLinks.querySelector('[aria-expanded="true"]')?.focus();
    }
    closeNavigation();
  });
  compact.addEventListener('change', closeNavigation);

  const viewer = document.getElementById('paperViewer');
  const viewerImage = viewer.querySelector('img');

  // srcset supplies the fast version. A failed request falls back to the native src.
  // A small per-directory bundle is fetched only if both image requests fail.
  const backupLists = new Map();
  const missingImages = new Map();
  const candidates = new WeakMap();
  const retried = new WeakSet();
  function relevant(image) {
    return !document.hidden && image.isConnected && !image.closest('.page:not(.active), [hidden]');
  }
  function retryImage(image, failure = missingImages.get(image)) {
    if (!failure || missingImages.get(image) !== failure || !relevant(image) || !navigator.onLine) return;
    missingImages.delete(image);
    if (candidates.has(image)) image.srcset = candidates.get(image);
    image.src = failure.source;
  }
  function recoverImage(image) {
    if (!image.hasAttribute('src') || campusPhotos.retryPanorama(image)) return;
    if (missingImages.has(image)) {
      if (image.src.startsWith('data:')) home?.figureFailed(image);
      return;
    }
    if (image.srcset && relevant(image)) {
      candidates.set(image, image.srcset);
      image.removeAttribute('srcset');
      return;
    }
    const source = image.getAttribute('src');
    if (!source?.startsWith('assets/')) return;
    // Compare the attempt itself: a return visit may fail at the identical URL.
    const failure = {source};
    missingImages.set(image, failure);
    if (!relevant(image)) return;
    if (location.protocol === 'file:' || !navigator.onLine) return home?.figureFailed(image);
    const folder = source.slice(0, source.lastIndexOf('/') + 1);
    if (!backupLists.has(folder)) {
      const request = fetch(folder + 'fallbacks.json').then(response => {
        if (!response.ok) throw new Error('No image backup');
        return response.json();
      }).catch(() => { backupLists.delete(folder); });
      backupLists.set(folder, request);
    }
    backupLists.get(folder).then(list => {
      const thumbnail = list?.[source.slice(folder.length)];
      if (missingImages.get(image) !== failure || !relevant(image)) return;
      if (thumbnail) image.src = thumbnail;
      else if (!retried.has(image)) {
        // A brief outage can also affect the backup. Retry once without a reload.
        retried.add(image);
        setTimeout(() => retryImage(image, failure), 1500);
      } else home?.figureFailed(image);
    });
  }
  document.addEventListener('error', event => {
    if (event.target instanceof HTMLImageElement && event.target !== viewerImage) {
      if (event.target === fontGate) useBodyFonts();
      recoverImage(event.target);
      scheduleQueue();
    }
  }, true);
  function retryMissing() {
    for (const image of missingImages.keys()) retryImage(image);
  }
  window.addEventListener('online', retryMissing);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) retryMissing();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) retryMissing();
  });

  function prioritize(image, priority = 'high') {
    image.parentElement.classList.remove('await-cover');
    image.fetchPriority = priority;
    image.loading = 'eager';
  }

  // currentSrc can still be empty while a request waits for its first byte.
  // Cancel exposed slots when leaving, preserving ready and deferred images.
  const suspendedPreviews = new WeakMap();
  function suspendPreviews(page) {
    const pending = [];
    for (const image of page.querySelectorAll('img[loading][src]')) {
      if (image.complete || prepared.has(image.srcset) || image.closest('.await-cover, [hidden]') || missingImages.has(image)) continue;
      pending.push([image, image.getAttribute('src'), image.srcset]);
      image.removeAttribute('src');
      image.removeAttribute('srcset');
      image.loading = 'lazy';
      image.fetchPriority = 'low';
    }
    if (pending.length) suspendedPreviews.set(page, pending);
  }
  function resumePreviews(page) {
    const pending = suspendedPreviews.get(page);
    if (!pending) return;
    suspendedPreviews.delete(page);
    for (const [image, source, sources] of pending) {
      if (sources) image.srcset = sources;
      image.src = source;
    }
  }

  // Use normal links so opening a paper preserves the current scroll and filters.
  const sourceCheckout = localPage && !document.documentElement.hasAttribute('data-offline');

  function readerHref(id, lang) {
    // Only the packaged ZIP includes the offline PDF.js bundle.
    if (sourceCheckout) return 'assets/papers/pdf/' + id + '.pdf';
    return 'assets/reader/index.html?' + new URLSearchParams({paper: id, lang});
  }

  const resultsPage = document.getElementById('page-results');
  function initResults() {
    const fileError = document.getElementById('pdfFileError');
    const retryFile = document.getElementById('pdfRetry');

    siteView.filters.forEach(btn => {
      btn.addEventListener('click', () => {
        siteView.selectResults(btn.dataset.filter);
        translateResults();
        clearFileNotice();
        if (siteView.filter === 'paper') firstScreen.start(resultsPage, activeCover.image);
        scheduleQueue();
        retryMissing();
        const hash = '#' + btn.id;
        if (location.hash !== hash) history.replaceState(null, '', hash);
      });
    });

    // Keep the working preview visible while the full-size figure downloads.
    const figureFile = document.getElementById('figureFile');
    let zoomOriginal;
    document.getElementById('resultsScroll').addEventListener('click', event => {
      const link = event.target.closest('.figure-zoom');
      if (!link || !viewer.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const image = link.closest('.paper').querySelector('.paper-figure img');
      prioritize(image);
      figureFile.href = link.href;
      viewerImage.alt = image.alt;
      zoomOriginal?.removeAttribute('src');
      viewerImage.src = image.currentSrc || image.src;
      viewer.showModal();
      const original = new Image();
      zoomOriginal = original;
      original.onload = async () => {
        try { await original.decode?.(); } catch { return; }
        if (original === zoomOriginal && viewer.open && figureFile.href === link.href) {
          viewerImage.src = original.src;
        }
      };
      original.fetchPriority = 'high';
      original.src = link.href;
    });
    viewer.addEventListener('click', event => {
      if (event.target !== viewer) return;
      const box = viewer.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) viewer.close();
    });
    viewer.addEventListener('close', () => {
      if (!viewer.open) {
        zoomOriginal?.removeAttribute('src');
        zoomOriginal = null;
        viewerImage.removeAttribute('src');
      }
    });

    const canDropPdf = () => siteView.page === resultsPage && siteView.filter !== 'project';

    function clearFileNotice() {
      if (!fileError.hidden) fileError.hidden = true;
      if (!retryFile.hidden) retryFile.hidden = true;
      retryFile.onclick = null;
    }

    // A dropped file stays on this device. Send it only to the tab created for this drop.
    function openDroppedFile(file) {
      clearFileNotice();
      const lang = language;
      const url = sourceCheckout
        ? URL.createObjectURL(file.slice(0, file.size, 'application/pdf'))
        : 'assets/reader/index.html?local=1&lang=' + lang;
      const reader = window.open(url, '_blank');
      if (!reader) {
        if (sourceCheckout) URL.revokeObjectURL(url);
        retryFile.onclick = () => openDroppedFile(file);
        retryFile.hidden = false;
        retryFile.focus();
        return;
      }
      if (sourceCheckout) {
        reader.opener = null;
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        return;
      }

      function onReady(event) {
        if (event.source !== reader || event.data !== 'luck-reader-ready') return;
        if (localPage ? !['null', 'file://'].includes(event.origin) : event.origin !== location.origin) return;
        cleanup();
        reader.postMessage({type: 'luck-pdf', file}, localPage ? '*' : location.origin);
      }
      function cleanup() {
        clearTimeout(timeout);
        window.removeEventListener('message', onReady);
        window.removeEventListener('pagehide', cleanup);
      }
      const timeout = setTimeout(cleanup, 30000);
      window.addEventListener('message', onReady);
      window.addEventListener('pagehide', cleanup);
    }

    async function previewLocalFile(file) {
      if (!file) return;
      clearFileNotice();
      // Publisher sign-in and error pages sometimes get saved with a .pdf extension.
      const header = await file.slice(0, 1024).text().catch(() => '');
      if (!canDropPdf()) return;
      if (!header.includes('%PDF-')) {
        fileError.hidden = false;
        fileError.scrollIntoView({block: 'nearest'});
        return;
      }
      openDroppedFile(file);
    }
    resultsPage.addEventListener('dragover', event => {
      if (!canDropPdf() || !event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      resultsPage.classList.add('pdf-drop');
    });
    resultsPage.addEventListener('dragleave', event => {
      if (!resultsPage.contains(event.relatedTarget)) resultsPage.classList.remove('pdf-drop');
    });
    resultsPage.addEventListener('drop', event => {
      resultsPage.classList.remove('pdf-drop');
      if (!canDropPdf() || !event.dataTransfer.files.length) return;
      event.preventDefault();
      previewLocalFile(event.dataTransfer.files[0]);
    });

    return {clearFileNotice};
  }

  // ---------- News: the home preview and yearly archive use the same records ----------
  const shortMonths = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const formatEmoji = {Oral: '🎤', Demo: '💻'};

  function newsEmoji(symbol) {
    return `<span class="news-emoji" aria-hidden="true">${symbol}</span>`;
  }

  function newsHeadline(item, inArchive = false) {
    const intro = `${newsEmoji('🎉')}&nbsp;Congratulations to`;
    const detail = item.award ? '🏆' : formatEmoji[item.format];
    const suffix = detail ? `&nbsp;${newsEmoji(detail)}` : '';
    const venue = `<span class="news-venue">${item.venue}</span>`;
    if (item.reviewer) {
      return `${intro} <strong class="advisor-name">${item.reviewer}</strong> on being named an ${item.award.name} for the February review cycle of ${venue}!${suffix}`;
    }
    if (item.advisor) {
      return `${intro} the team advised by <strong class="advisor-name">${item.advisor}</strong> on winning ${item.award.name} at the ${venue}!${suffix}`;
    }
    // An acceptance can be announced before the paper has a public title or PDF.
    if (item.type === 'paper' && !item.title) {
      return `${intro} <strong>${item.author}</strong>, whose paper was accepted at ${venue}!`;
    }
    let outcome = `was accepted at ${venue}.`;
    if (item.award) outcome = `won the ${item.award.name} at ${venue}.`;
    else if (item.format === 'Oral') outcome = `was selected for oral presentation at ${venue}.`;
    else if (item.track === 'Main Conference') outcome = `was accepted for the main conference at ${venue}.`;

    // Keep hyphenated names like IM-POI and GER-LLM intact without grouping the whole phrase.
    const subject = item.subject.replace(/\b\w+(?:-\w+)+\b/g, '<span class="news-term">$&</span>');
    let sentence = `${subject} ${outcome}`;
    // Home previews already link to the archive. Keep separate paper and award destinations.
    if (inArchive && item.type === 'paper') {
      const awardUrl = item.award?.url;
      sentence = `<a class="paper-link" href="${item.url || readerHref(item.id, language)}" title="${item.title}" target="_blank" rel="noopener noreferrer">${awardUrl ? subject : sentence}</a>`;
      if (awardUrl) sentence += `<a href="${awardUrl}" target="_blank" rel="noopener noreferrer"> ${outcome}</a>`;
    }
    return `${intro} <strong>${item.author}</strong> and coauthors! <span class="news-outcome">${sentence}${suffix}</span>`;
  }

  function newsEntry(item) {
    const month = item.date.split('-')[1];
    const date = month ? `<time datetime="${item.date}">${shortMonths[Number(month) - 1]}</time>` : '';
    // An award-winning paper belongs to both filters but has one permanent anchor.
    const kinds = item.type === 'paper' && item.award ? 'paper award' : item.type;
    const paper = item.title ? ` data-paper="${item.id}"` : '';
    const reference = item.type === 'award' ? `
          <p class="news-reference">
            <a class="paper-badge" href="${item.url}" target="_blank" rel="noopener noreferrer">${item.award.label || item.award.name}</a>
          </p>` : '';

    return `
      <article class="news-entry"${paper} id="news-${item.id}" data-kind="${kinds}" aria-labelledby="title-${item.id}">
        ${date}
        <div class="news-copy">
          <h3 id="title-${item.id}">${newsHeadline(item, true)}</h3>${reference}
        </div>
      </article>`;
  }

  function renderPreview() {
    // Only local editorial data is used here. URL parameters select existing rows.
    document.getElementById('newsStack').innerHTML = NEWS.slice(0, 3).map(item => `
      <article>
        <a class="news-preview-link" href="#news-${item.id}" data-nav="news">
          <time datetime="${item.date}">${item.date.replace('-', '.')}</time>
          <h3>${newsHeadline(item)}</h3>
        </a>
      </article>`).join('');
  }

  function initNews() {
    const newsList = document.getElementById('newsList');
    const newsYear = document.getElementById('newsYear');
    const newsTypes = [...document.querySelectorAll('[data-news-type]')];
    const newsEmpty = document.getElementById('newsEmpty');
    const newsCount = document.getElementById('newsCount');
    const byYear = new Map();
    let newsGroups, newsFilter;

    function renderArchive() {
      for (const item of NEWS) {
        const year = item.date.slice(0, 4);
        if (!byYear.has(year)) {
          byYear.set(year, []);
          newsYear.add(new Option(year, year));
        }
        byYear.get(year).push(item);
      }
      // The rows and their kinds are stable across changes to type and year.
      newsList.innerHTML = Array.from(byYear, ([year, items]) => `
        <section class="news-year-group" data-year="${year}" aria-labelledby="year-${year}">
          <h2 id="year-${year}">${year}</h2>
          <div>
            ${items.map(newsEntry).join('')}
          </div>
        </section>`).join('');
      newsGroups = Array.from(newsList.children, group => ({
        group, rows: Array.from(group.querySelectorAll('article'), row => ({
          row, kinds: row.dataset.kind.split(' ')
        }))
      }));
    }

    function applyNewsFilter(params) {
      const requestedType = params.get('type');
      const type = newsTypes.some(btn => btn.dataset.newsType === requestedType) ? requestedType : 'all';
      const year = byYear.has(params.get('year')) ? params.get('year') : 'all';
      if (newsFilter?.type === type && newsFilter.year === year && newsFilter.language === language) return;
      newsFilter = {type, year, language};
      newsTypes.forEach(btn => setAttr(btn, 'aria-pressed', btn.dataset.newsType === type));
      if (newsYear.value !== year) newsYear.value = year;
      let count = 0;
      for (const {group, rows} of newsGroups) {
        const inYear = year === 'all' || year === group.dataset.year;
        let visible = 0;
        for (const {row, kinds} of rows) {
          const show = inYear && (type === 'all' || kinds.includes(type));
          if (row.hidden === show) row.hidden = !show;
          if (show) visible++;
        }
        if (group.hidden !== (visible === 0)) group.hidden = visible === 0;
        count += visible;
      }
      if (newsEmpty.hidden !== (count > 0)) newsEmpty.hidden = count > 0;
      newsCount.textContent = language === 'en'
        ? `${count} news ${count === 1 ? 'item' : 'items'}` : `共 ${count} 条新闻`;
    }

    function changeNewsFilter(type, year) {
      const params = new URLSearchParams();
      if (type !== 'all') params.set('type', type);
      if (year !== 'all') params.set('year', year);
      const hash = '#news' + (params.toString() ? '?' + params : '');
      if (location.hash !== hash) history.pushState(null, '', hash);
      applyNewsFilter(params);
      scheduleQueue();
    }
    newsTypes.forEach(btn => btn.addEventListener('click', () => changeNewsFilter(btn.dataset.newsType, newsYear.value)));
    newsYear.addEventListener('change', () => {
      const selected = newsTypes.find(btn => btn.getAttribute('aria-pressed') === 'true');
      changeNewsFilter(selected.dataset.newsType, newsYear.value);
    });
    document.getElementById('clearNews').addEventListener('click', () => {
      changeNewsFilter('all', 'all');
      newsTypes[0].focus({preventScroll: true});
    });

    renderArchive();
    return applyNewsFilter;
  }

  // The homepage accordion only changes the preview. Its links still open the full research sections.
  function initHome() {
    renderPreview();
    const research = document.getElementById('home-research');
    const tabs = [...research.querySelectorAll('[role="tab"]')];
    const researchPanel = document.getElementById('researchPanel');
    const preview = researchPanel.querySelector('.research-preview');
    const slides = preview.querySelectorAll('.research-slide');
    const marker = research.querySelector('.research-marker');
    const figures = [...slides].map(slide => slide.querySelector('img'));
    let selectedTopic = 0;
    let shownTopic = 0;
    let topicHoverTimer;
    const failedTopics = new Set();
    const homePage = research.closest('.page');
    const onHome = () => siteView.page === homePage;

    function nextAvailable() {
      for (let offset = 1; offset < tabs.length; offset++) {
        const index = (selectedTopic + offset) % tabs.length;
        if (!failedTopics.has(index)) return index;
      }
      return -1;
    }

    // The progress line is the clock. Pause it in place while the reader inspects a figure.
    let inspecting = false;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const timers = tabs.map(tab => tab.querySelector('.research-timer'));
    const rotation = timers[selectedTopic].animate?.(
      [{transform: 'scaleX(0)'}, {transform: 'scaleX(1)'}], {duration: 5000, fill: 'both'}
    );
    rotation?.pause();
    if (rotation) rotation.onfinish = () => {
      // A click can reset the clock before a queued finish event is delivered.
      if (rotation.playState === 'finished' && onHome()) {
        const next = nextAvailable();
        if (next !== -1) selectTopic(next);
      }
    };

    function updateRotation() {
      if (!rotation) return;
      const reading = document.activeElement?.matches(
        '.research-tab:focus-visible, .research-link:focus-visible, .research-preview:focus-visible'
      );
      const paused = document.hidden || !onHome() || reducedMotion.matches || !research.classList.contains('in-view') ||
        inspecting || reading || shownTopic !== selectedTopic || !isReady(figures[selectedTopic]) ||
        researchPanel.hasAttribute('aria-busy') || nextAvailable() === -1;
      if (paused) {
        if (rotation.playState !== 'paused') rotation.pause();
      } else if (rotation.playState !== 'running') rotation.play();
    }

    for (const area of [research.querySelector('[role="tablist"]'), researchPanel]) {
      // Scrolling the section under a stationary cursor also fires pointerenter.
      area.addEventListener('pointermove', event => {
        if (inspecting || event.pointerType === 'touch') return;
        inspecting = true;
        updateRotation();
      });
      area.addEventListener('pointerleave', event => {
        if (!inspecting || event.pointerType === 'touch') return;
        inspecting = false;
        updateRotation();
      });
    }
    research.addEventListener('focusin', updateRotation);
    research.addEventListener('focusout', updateRotation);
    reducedMotion.addEventListener('change', updateRotation);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        cancelTopicHover();
        inspecting = false;
        decodeVersion++;
      } else if (onHome()) showFigure(selectedTopic);
      updateRotation();
    });

    // Never replace a working slide with a broken image or a stale decode.
    let decodeVersion = 0;
    function bindPreview(index) {
      const tab = tabs[index];
      const link = tab.nextElementSibling;
      researchPanel.setAttribute('aria-labelledby', tab.id);
      researchPanel.removeAttribute('aria-busy');
      preview.removeAttribute('aria-disabled');
      preview.setAttribute('href', link.hash);
      preview.setAttribute('aria-labelledby', link.getAttribute('aria-labelledby'));
    }
    function disablePreview() {
      preview.removeAttribute('href');
      preview.setAttribute('aria-disabled', 'true');
    }
    function figureFailed(image) {
      const index = figures.indexOf(image);
      if (index < 0) return;
      failedTopics.add(index);
      if (!onHome() || index !== selectedTopic) return;
      const previous = isReady(figures[shownTopic]) && !failedTopics.has(shownTopic);
      const next = previous ? shownTopic : nextAvailable();
      if (next !== -1) selectTopic(next);
      else {
        // Keep the topic links usable even when every source is offline.
        disablePreview();
        researchPanel.removeAttribute('aria-busy');
        updateRotation();
      }
    }
    async function showFigure(index) {
      const image = figures[index];
      if (!onHome() || document.hidden || index !== selectedTopic || !isReady(image)) return;
      const version = ++decodeVersion;
      const source = image.currentSrc;
      try { await image.decode?.(); } catch { if (!isReady(image)) return; }
      if (version !== decodeVersion || index !== selectedTopic || source !== image.currentSrc ||
          !onHome() || document.hidden || !isReady(image)) return;
      bindPreview(index);
      if (shownTopic !== index) {
        slides[shownTopic].classList.remove('is-current');
        slides[index].classList.add('is-current');
        shownTopic = index;
      }
      scheduleQueue();
      updateRotation();
    }
    figures.forEach((image, index) => {
      image.addEventListener('load', () => {
        failedTopics.delete(index);
        if (index === selectedTopic) showFigure(index);
        // While retrying, keep the user's choice even if a different image arrives first.
        else if (onHome() && failedTopics.has(selectedTopic) && missingImages.has(figures[selectedTopic]) &&
                 !researchPanel.hasAttribute('aria-busy')) selectTopic(index);
        else if (onHome()) {
          window.decodeAhead?.(image);
          updateRotation();
        }
      });
    });

    function cancelTopicHover() {
      clearTimeout(topicHoverTimer);
      topicHoverTimer = null;
    }

    function selectTopic(index) {
      cancelTopicHover();
      const image = figures[index];
      prioritize(image);
      if (index === selectedTopic) {
        if (missingImages.has(image)) retryImage(image);
        else showFigure(index);
        return;
      }
      if (rotation) {
        rotation.pause();
        rotation.currentTime = 0;
        rotation.effect.target = timers[index];
      }
      decodeVersion++;
      const previous = tabs[selectedTopic];
      const tab = tabs[index];
      selectedTopic = index;
      previous.setAttribute('aria-selected', 'false');
      previous.tabIndex = -1;
      tab.setAttribute('aria-selected', 'true');
      tab.tabIndex = 0;
      marker.style.transform = 'translateY(' + index * 100 + '%)';
      // Keep the previous artwork until decode completes, without a stale navigation target.
      researchPanel.setAttribute('aria-busy', 'true');
      disablePreview();
      if (isReady(image)) showFigure(index);
      else if (missingImages.has(image) && !navigator.onLine) figureFailed(image);
      else retryImage(image);
    }

    tabs.forEach((tab, index) => {
      const item = tab.closest('.research-item');
      // Ignore rows crossed on the way to another topic. Clicks and keys remain immediate.
      item.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch' || event.buttons || index === selectedTopic || topicHoverTimer) return;
        topicHoverTimer = setTimeout(() => selectTopic(index), 70);
      });
      item.addEventListener('pointerleave', cancelTopicHover);
      tab.addEventListener('click', () => selectTopic(index));
      tab.addEventListener('keydown', event => {
        let next;
        switch (event.key) {
          case 'ArrowDown': case 'ArrowRight': next = (index + 1) % tabs.length; break;
          case 'ArrowUp': case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
          case 'Home': next = 0; break;
          case 'End': next = tabs.length - 1; break;
          default: return;
        }
        event.preventDefault();
        selectTopic(next);
        tabs[next].focus({preventScroll: true});
      });
    });

    // Reobserve on entry even if a quick round trip never crossed the threshold.
    const researchObserver = window.IntersectionObserver && new IntersectionObserver(entries => {
      const visible = onHome() && entries.at(-1).intersectionRatio >= .25;
      research.classList.toggle('in-view', visible);
      if (visible) prioritize(figures[selectedTopic]);
      else {
        cancelTopicHover();
        inspecting = false;
      }
      updateRotation();
    }, {threshold: .25});

    return {
      figureFailed,
      nearbyFigure() {
        const {top, bottom} = research.getBoundingClientRect();
        if (bottom > 0 && top < 1.5 * innerHeight) return figures[selectedTopic];
      },
      nextFigure(coverReady) {
        if (!window.scrollY || !isReady(figures[selectedTopic])) return;
        if (!research.classList.contains('in-view')) {
          const {top, bottom} = research.getBoundingClientRect();
          if (bottom <= 0 || top >= innerHeight) return;
        }
        // Only the immediate successor has a deadline while the hero is loading.
        const count = coverReady ? figures.length - 1 : 1;
        for (let offset = 1; offset <= count; offset++) {
          const image = figures[(selectedTopic + offset) % figures.length];
          if (!image.complete && image.loading === 'lazy') return image;
        }
      },
      enter(target) {
        researchObserver?.observe(research);
        if (target === research) prioritize(figures[selectedTopic]);
        showFigure(selectedTopic);
      },
      leave() {
        researchObserver?.disconnect();
        decodeVersion++;
        inspecting = false;
        cancelTopicHover();
        research.classList.remove('in-view');
        updateRotation();
      }
    };
  }

  // Reuse the image primed by the head or the navigation panel. Only the
  // active header and its title need resize notifications.
  let activeCover, pendingCover, coverBottom, upwardTravel = 0;
  function showCover(page, section) {
    if (activeCover && headerSizes) {
      headerSizes.unobserve(activeCover.hero);
      headerSizes.unobserve(activeCover.copy);
    }
    const hero = page.querySelector('.page-hero');
    const copy = hero.querySelector('.hero-copy');
    const image = campusPhotos.attach(page);
    activeCover = {hero, copy, image};
    upwardTravel = 0;
    headerSizes?.observe(hero);
    headerSizes?.observe(copy);
    if (image.hasAttribute('src') && image.complete && !image.naturalWidth) recoverImage(image);
    // An anchor can land near the top on a tall screen. Measure before deciding
    // whether to start a previously skipped cover.
    pendingCover = section && image.hasAttribute('src') ? null : page.dataset.page;
  }

  // Measure geometry on navigation and resize. Ordinary scroll frames only read scrollY.
  const thumb = document.createElement('div');
  thumb.className = 'page-thumb';
  thumb.setAttribute('aria-hidden', 'true');
  document.body.append(thumb);
  document.documentElement.classList.add('has-page-thumb');
  let scrollRange = 0, thumbScale = 0, hideTimer, drag;
  let headerBoundary = 0, frame = 0, layoutDirty = false, scrolled = false;
  const headerSizes = window.ResizeObserver && new ResizeObserver(scheduleLayout);
  headerSizes?.observe(document.body);
  headerSizes?.observe(navbar);

  function measureLayout() {
    layoutDirty = false;
    const root = document.documentElement;
    const {hero, copy, image} = activeCover;
    const width = image.clientWidth, height = image.clientHeight;
    const top = hero.offsetTop;
    coverBottom = top + hero.offsetHeight - 60;
    headerBoundary = top + copy.offsetTop - navbar.offsetHeight - 40;
    const track = Math.max(0, root.clientHeight - 8);
    const total = root.scrollHeight;
    const length = Math.max(32, track * root.clientHeight / total);
    scrollRange = Math.max(0, total - root.clientHeight);
    thumbScale = scrollRange && length < track ? (track - length) / scrollRange : 0;
    const y = window.scrollY;
    campusPhotos.size(image, width, height);
    if (thumb.hidden !== !thumbScale) thumb.hidden = !thumbScale;
    if (Math.abs(parseFloat(thumb.style.height || '0') - length) > .01) thumb.style.height = length + 'px';
    syncScroll(y);
  }

  function syncScroll(y) {
    const moved = scrolled && y !== previousY;
    if (y !== previousY) scrollingDown = y > previousY;
    if (moved) {
      upwardTravel = scrollingDown ? 0 : upwardTravel + previousY - y;
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(finishScroll, 90);
    }
    previousY = y;
    if (y > 0 && !fontGate && document.documentElement.classList.contains('intro-fonts')) {
      const figure = siteView.page.dataset.page === 'home' && home?.nearbyFigure();
      waitForPicture(figure);
    }
    if (pendingCover && y < coverBottom) {
      if (warming.has(pendingCover)) detachWarmImage(pendingCover);
      campusPhotos.load(pendingCover, 'high');
      pendingCover = null;
    } else if (pendingCover && moved && upwardTravel >= 40 && y < coverBottom + innerHeight &&
        canLoadImages() && !activeCover.image.hasAttribute('src')) {
      campusPhotos.load(pendingCover, 'low');
      watchWarmImage(pendingCover, activeCover.image, 'cover');
    }
    navbar.classList.toggle('over-campus', y < headerBoundary);
    if (thumbScale && !navLinks.classList.contains('mobile-open')) {
      const offset = Math.max(0, Math.min(scrollRange, y)) * thumbScale;
      thumb.style.transform = 'translateY(' + offset + 'px)';
      if (scrolled) showThumb();
    }
    scrolled = false;
  }

  function showThumb() {
    clearTimeout(hideTimer);
    if (!thumb.classList.contains('scrolling')) thumb.classList.add('scrolling');
    if (!drag) hideTimer = setTimeout(() => thumb.classList.remove('scrolling'), 650);
  }

  function renderFrame() {
    frame = 0;
    if (layoutDirty) measureLayout();
    else if (scrolled) syncScroll(window.scrollY);
  }

  function scheduleLayout() {
    layoutDirty = true;
    if (!frame) frame = requestAnimationFrame(renderFrame);
  }

  if (!headerSizes) window.addEventListener('load', scheduleLayout);
  window.addEventListener('resize', scheduleLayout);
  window.addEventListener('scroll', () => {
    scrolled = true;
    if (!frame) frame = requestAnimationFrame(renderFrame);
  }, {passive: true});

  thumb.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || !thumbScale) return;
    event.preventDefault();
    thumb.setPointerCapture(event.pointerId);
    drag = {start: event.clientY, offset: window.scrollY};
    showThumb();
  });
  thumb.addEventListener('pointermove', event => {
    if (drag && thumbScale) {
      window.scrollTo(0, drag.offset + (event.clientY - drag.start) / thumbScale);
    }
  });
  thumb.addEventListener('lostpointercapture', () => {
    drag = null;
    showThumb();
  });

  // ---------- Page switching ----------
  // Build each page's controls once, on first entry. Plain hash links and the
  // offline ZIP use the same synchronous route, without a second script fetch.
  let home, results, filterNews;
  let highlightTimer;

  function ensureNews() {
    filterNews ??= initNews();
  }

  function switchPage(hash, moveFocus = true) {
    const route = siteView.resolve(hash, ensureNews);
    if (!route) {
      if (!activeCover) switchPage('#home', false);
      return;
    }
    const {page, target, section, query} = route;
    clearTimeout(scrollTimer);
    scrollTimer = null;
    const previous = siteView.page;
    const name = page.dataset.page;
    if ((section || (activeCover && previous !== page)) && typeof loadContent === 'function') loadContent();
    // Keep a matching hover request alive when the navigation panel closes.
    if (readerPause) {
      clearReaderPause();
      firstScreen.pause(false);
    }
    // Manage an unfinished active header and a detached preload through the
    // same queue. A quick return can reclaim either exact image in place.
    const oldKey = previous.dataset.page;
    if (page !== previous && activeCover && !activeCover.image.complete &&
        activeCover.image.hasAttribute('src') && !warming.has(oldKey)) {
      watchWarmImage(oldKey, activeCover.image, 'cover');
    }
    stopWarming(section ? target.id : name);
    if (page !== previous) {
      suspendPreviews(previous);
      if (previous.dataset.page === 'home') home?.leave();
      if (previous === resultsPage) results?.clearFileNotice();
    }
    if (!section) campusPhotos.prime(name, 'high');
    if (name === 'home') home ??= initHome();
    if (page === newsPage) ensureNews();
    if (page === resultsPage) {
      results ??= initResults();
      results.clearFileNotice();
    }
    if (viewer.open) viewer.close();
    closeNavigation();
    // Translate while the destination is still hidden. Measuring a visible
    // Chinese template on the way to an English page can fetch both fonts.
    translatePage(page, route.filter);
    if (page === newsPage) filterNews(new URLSearchParams(query));
    siteView.activate(route, warming.has(oldKey));
    if (page !== previous) resumePreviews(page);
    const first = section && target.querySelector('.research-slide.is-current img, .research-image img, .photo-track img');
    if (first) prioritize(first);

    if (page !== previous || !activeCover) {
      updateTitle();
      showCover(page, section);
    }
    retryMissing();
    if (name === 'home') home.enter(target);

    clearTimeout(highlightTimer);
    document.querySelector('.nav-arrival')?.classList.remove('nav-arrival');
    if (section) {
      target.classList.add('nav-arrival');
      highlightTimer = setTimeout(() => target.classList.remove('nav-arrival'), 1800);
    }
    const destination = target || page.querySelector('h1');
    if (moveFocus) {
      if (!destination.matches('button') && !destination.hasAttribute('tabindex')) destination.tabIndex = -1;
      destination.focus({preventScroll: true});
    }
    scheduleBodyFonts(page, section, section ? first : activeCover.image);
    if (section) target.scrollIntoView({block: 'start'});
    else if (window.scrollY) window.scrollTo({top: 0});
    measureLayout();
    scrollingDown = true;
    if (section) firstScreen.start(page, null, target);
    else firstScreen.start(page, activeCover.image);
    coverReady();
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-nav], .nav-options a');
    if (!link || !link.hasAttribute('href') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // On touch, the first tap previews the section. Tapping its title again follows the link.
    if (compact.matches && link.matches('.nav-link[aria-expanded="false"]') &&
        (event.pointerType === 'touch' || (event.detail && matchMedia('(hover: none)').matches))) {
      showPanel(link);
      anticipate(link, true);
      document.getElementById(link.getAttribute('aria-controls')).scrollIntoView({block: 'nearest'});
      return;
    }
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    const previous = siteView.page;
    switchPage(link.hash);
    if (siteView.page !== previous) rememberVisit(siteView.page.dataset.page);
  });
  window.addEventListener('popstate', () => switchPage(location.hash));

  // ---------- Footer Year ----------
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // ---------- i18n (CN / EN) ----------
  // Each section remembers its original Chinese copy and the last language it displayed.
  const translations = new WeakMap();
  const langBtns = document.querySelectorAll('[data-lang-opt]');
  const shared = [navbar, footerLinks.closest('footer'), viewer];
  const ZH_TITLE = document.title;
  let language;

  function translate(root) {
    let copy = translations.get(root);
    if (!copy) {
      // Keep hidden result panels out of the translation cache until selected.
      const nodes = selector => {
        const items = root.querySelectorAll(selector);
        return root === resultsPage ? [...items].filter(el => !el.closest('[data-results-kind]')) : items;
      };
      copy = {
        labels: Array.from(nodes('[data-i18n], [data-name-en]'), el => {
          const zh = el.dataset.i18nOrig ?? el.textContent;
          return {el, zh, en: el.dataset.nameEn ?? I18N.en[el.dataset.i18n] ?? zh};
        }),
        images: Array.from(nodes('[data-alt-en]'), el => (
          {el, zh: el.alt, en: el.dataset.altEn}
        )),
        papers: Array.from(nodes(localPaper), link => (
          {link, id: link.closest('[data-paper]').dataset.paper}
        ))
      };
      translations.set(root, copy);
    }
    if (copy.language === language) return;
    for (const item of copy.labels) {
      const text = item[language];
      if (item.el.textContent !== text) item.el.textContent = text;
    }
    for (const item of copy.images) {
      if (item.el.alt !== item[language]) item.el.alt = item[language];
    }
    for (const {link, id} of copy.papers) {
      const href = readerHref(id, language);
      if (link.getAttribute('href') !== href) link.href = href;
    }
    if (root.dataset.page === 'members') {
      const subject = language === 'en' ? 'Joining the LUCK Research Group' : '申请加入 LUCK 研究组';
      for (const link of root.querySelectorAll('#join-contact a[href^="mailto:"]')) {
        link.href = link.href.split('?')[0] + '?subject=' + encodeURIComponent(subject);
      }
    }
    copy.language = language;
  }

  function translateResults(kind = siteView.filter) {
    for (const group of siteView.groups) {
      if (group.dataset.resultsKind === kind) translate(group);
    }
  }

  function translatePage(page, kind) {
    translate(page);
    if (page === resultsPage) translateResults(kind);
  }

  function updateTitle() {
    const activePage = siteView.page;
    const site = language === 'en' ? I18N.en['doc.title'] : ZH_TITLE;
    const title = activePage.dataset.page === 'home' ? site : activePage.querySelector('h1').textContent + ' | ' + site;
    if (document.title !== title) document.title = title;
  }

  function applyLang(lang) {
    const first = !language;
    language = lang;
    setLanguage(lang);
    shared.forEach(translate);
    langBtns.forEach(btn => setAttr(btn, 'aria-pressed', btn.dataset.langOpt === lang));
    setAttr(navLinks, 'aria-label', lang === 'en' ? 'Main navigation' : '主导航');
    setAttr(footerLinks, 'aria-label', lang === 'en' ? 'Footer navigation' : '页脚导航');
    if (first) return;
    translatePage(siteView.page);
    if (siteView.page === newsPage) filterNews(new URLSearchParams(readRoute(location.hash).query));
    updateTitle();
    if (navLinks.classList.contains('mobile-open')) updateToggleLabel();
    else closeNavigation();
    scheduleLayout();
  }

  langBtns.forEach(btn => btn.addEventListener('click', () => {
    const lang = btn.dataset.langOpt;
    if (language === lang) return;
    try { localStorage.setItem('luck-lang', lang); } catch (e) {}
    applyLang(lang);
  }));

  applyLang(document.documentElement.dataset.lang || 'en');
  switchPage(location.hash, false);
  // The logo or a fast failed request may predate the deferred script.
  for (const image of document.images) {
    if (image.hasAttribute('src') && image.complete && !image.naturalWidth) recoverImage(image);
  }
  clearTimeout(bootTimeout);
  document.documentElement.classList.remove('i18n-boot', 'header-ready');
  window.removeEventListener('hashchange', showStaticPage);
});
