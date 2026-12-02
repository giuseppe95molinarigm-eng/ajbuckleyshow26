// Paginates #src into fixed 324 x 576 pt pages inside #book.
// Blocks are the .b elements of each flow section (or the .b items of a list inside it).
//   .keep  never split (ingredient boxes, steps, The Reveal, list items)
//   .kwn   keep with next: moves to the next page with the block that follows it
//   .split a plain paragraph that may break between lines (2 lines minimum each side)
(async function () {
  await document.fonts.ready;
  await Promise.all([...document.images].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));

  const book = document.getElementById('book');
  const src = document.getElementById('src');
  const problems = [];
  const recipes = [];
  const LIST_CONTAINERS = 'ul.toc, ol.rules';

  function newPage(section, extra) {
    const page = document.createElement('div');
    page.className = 'page ' + [...section.classList].filter(c => c !== 'flow').join(' ') + (extra ? ' ' + extra : '');
    const content = document.createElement('div'); content.className = 'content';
    const inner = document.createElement('div'); inner.className = 'inner';
    content.appendChild(inner); page.appendChild(content);
    book.appendChild(page);
    page._inner = inner; page._blocks = [];
    return page;
  }
  const limit = page => page.querySelector('.content').clientHeight;
  const used = page => page._inner.getBoundingClientRect().height;
  const fits = page => used(page) <= limit(page) + 0.5;

  // Flatten a section into block entries: {tpl, container}
  function entries(section) {
    const out = [];
    for (const child of section.children) {
      if (child.matches(LIST_CONTAINERS)) {
        for (const li of child.children) out.push({ tpl: li, container: child });
      } else out.push({ tpl: child, container: null });
    }
    return out;
  }

  function place(page, entry, el) {
    let target = page._inner;
    if (entry.container) {
      const last = page._inner.lastElementChild;
      if (last && last._src === entry.container) target = last;
      else { target = entry.container.cloneNode(false); target._src = entry.container; page._inner.appendChild(target); }
    }
    target.appendChild(el);
    page._blocks.push({ entry, el });
  }
  function unplace(page) {
    const b = page._blocks.pop();
    const parent = b.el.parentNode;
    b.el.remove();
    if (parent !== page._inner && !parent.children.length) parent.remove();
    return b;
  }

  function splitParagraph(page, entry, el) {
    if (el.children.length) return null;
    const words = el.textContent.trim().split(/\s+/);
    const lh = parseFloat(getComputedStyle(el).lineHeight);
    let lo = 0, hi = words.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      el.textContent = words.slice(0, mid).join(' ');
      if (fits(page)) lo = mid; else hi = mid - 1;
    }
    el.textContent = words.slice(0, lo).join(' ');
    const linesA = lo ? Math.round(el.getBoundingClientRect().height / lh) : 0;
    const rest = el.cloneNode(false);
    rest.textContent = words.slice(lo).join(' ');
    // measure remaining lines off-page
    src.appendChild(rest);
    const linesB = Math.round(rest.getBoundingClientRect().height / lh);
    rest.remove();
    if (linesA < 2 || linesB < 2) { el.textContent = words.join(' '); return null; }
    el.classList.add('cont-a');
    rest.classList.add('cont-b');
    return rest;
  }

  function layoutFlow(section, extra) {
    const pages = [];
    let page = newPage(section, extra); pages.push(page);
    const queue = entries(section).map(e => ({ entry: e, el: e.tpl.cloneNode(true) }));
    let guard = 0;
    while (queue.length) {
      if (++guard > 5000) { problems.push('pagination loop in ' + (section.id || section.dataset.recipe)); break; }
      const { entry, el } = queue.shift();
      place(page, entry, el);
      if (fits(page)) continue;
      const alone = page._blocks.length === 1;
      if (alone) { // does not fit even on an empty page
        problems.push('block taller than a page: ' + el.textContent.slice(0, 60));
        page = newPage(section, extra); pages.push(page); continue;
      }
      if (el.classList.contains('split')) {
        const rest = splitParagraph(page, entry, el);
        if (rest) { queue.unshift({ entry, el: rest }); page = newPage(section, extra); pages.push(page); continue; }
      }
      const carried = [unplace(page)];
      // carry keep-with-next blocks, but never empty the page completely
      while (page._blocks.length > 1 && page._blocks[page._blocks.length - 1].el.classList.contains('kwn')) carried.unshift(unplace(page));
      queue.unshift(...carried.map(b => ({ entry: b.entry, el: b.el })));
      page = newPage(section, extra); pages.push(page);
    }
    // drop trailing empty pages
    while (pages.length > 1 && !pages[pages.length - 1]._blocks.length) pages.pop().remove();
    return pages;
  }

  const TIGHT = ['', 'tight1', 'tight1 tight2', 'tight1 tight2 tight3', 'tight1 tight2 tight3 tight4'];

  for (const section of [...src.children]) {
    if (section.classList.contains('fixed')) {
      const page = document.createElement('div');
      page.className = 'page fixedpage';
      if (section.dataset.folio === 'none') page.dataset.folio = 'none';
      page.appendChild(section);
      book.appendChild(page);
      continue;
    }
    let pages, level = 0;
    if (section.classList.contains('recipe') || section.classList.contains('fit')) {
      const tries = [];
      for (let t = 0; t < TIGHT.length; t++) {
        const p = layoutFlow(section, TIGHT[t]);
        tries.push(p);
        p.forEach(pg => pg.remove());
      }
      // fewest pages first; then the smallest empty gap left at the foot of the non-final pages
      const score = p => p.length * 10000 + p.slice(0, -1).reduce((a, pg) => a + (limit(pg) - used(pg)), 0) + tries.indexOf(p) * 15;
      level = tries.reduce((best, p, i) => score(p) < score(tries[best]) ? i : best, 0);
      pages = tries[level];
      pages.forEach(pg => book.appendChild(pg));
      const last = pages[pages.length - 1];
      recipes.push({ title: section.dataset.recipe, pages: pages.length, tight: level,
        lastFill: Math.round(100 * used(last) / limit(last)) });
    } else {
      pages = layoutFlow(section, '');
    }
    if (section.id) pages[0].id = section.id;
    if (section.dataset.outline) { pages[0].dataset.outline = section.dataset.outline; pages[0].dataset.level = section.dataset.level; }
  }

  // folios, checks
  const all = [...book.children];
  all.forEach((pg, i) => {
    if (pg.dataset.folio === 'none') return;
    const f = document.createElement('div'); f.className = 'folio'; f.textContent = String(i + 1); pg.appendChild(f);
    if (pg._inner) {
      if (!pg._inner.textContent.trim()) problems.push(`page ${i + 1} is empty`);
      if (!fits(pg)) problems.push(`page ${i + 1} overflows`);
    }
  });
  if (/back to contents/i.test(book.textContent)) problems.push('"Back to contents" still present');
  // every ingredient list must sit whole on one page (it is a single .keep block, so check it was not clipped)
  book.querySelectorAll('.need').forEach(n => {
    const pg = n.closest('.page'); const c = pg.querySelector('.content').getBoundingClientRect();
    if (n.getBoundingClientRect().bottom > c.bottom + 0.5) problems.push('ingredient list clipped on page ' + (all.indexOf(pg) + 1));
  });
  src.remove();
  const outline = [...book.querySelectorAll('[data-outline]')].map(el => ({
    title: el.dataset.outline, level: +el.dataset.level, page: all.indexOf(el.closest('.page')) }));
  window.__report = { pages: all.length, recipes, problems, outline };
  window.__done = true;
})();
