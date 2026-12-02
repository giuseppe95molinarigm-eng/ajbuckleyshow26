// Sneaky Healthy Treats, mobile PDF (4.5 x 8 in), revision 2.
// Same engine as ../delicious-discipline: book.html is built here, paginate.js lays it out
// in Chromium, outline.py adds the bookmarks.
//
//   NODE_PATH=$(npm root -g) node build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.join(here, 'Sneaky_Healthy_Treats_Mobile.pdf');

const pick = (s, re) => { const m = s.match(re); return m ? m[1].trim() : ''; };
const all = (s, re) => [...s.matchAll(re)].map(m => m[1].trim());

function parseRecipe(file) {
  const x = fs.readFileSync(path.join(here, 'source', file), 'utf8').replace(/\s*\n\s*/g, ' ')
    .replace(/<a href="(k\d\d)\.xhtml">/g, '<a class="xref" href="#$1">');
  const job = cls => pick(x, new RegExp(`<div class="job ${cls}">\\s*<h3>.*?</h3>\\s*<p>(.*?)</p>`));
  return {
    id: file.slice(1, 3),
    title: pick(x, /<h1[^>]*>(.*?)<\/h1>/),
    stats: pick(x, /<p class="stats">(.*?)<\/p>/).split(' · '),
    headnote: pick(x, /<div class="headnote">\s*<p>(.*?)<\/p>/),
    need: all(pick(x, /<ul class="need">(.*?)<\/ul>/), /<li>(.*?)<\/li>/g),
    steps: all(pick(x, /<ol class="steps">(.*?)<\/ol>/), /<li>(.*?)<\/li>/g),
    kid: job('kid'), grown: job('grown'), sneak: job('sneak'),
  };
}
const nb = s => s.replace(/(\d) (\d\/\d)/g, '$1 $2').replace(/(\d) by (\d)/g, '$1 by $2');

const ids = Array.from({ length: 20 }, (_, i) => String(i + 1).padStart(2, '0'));
const recipes = ids.map(id => parseRecipe(`k${id}.xhtml`));
const folioless = 'data-folio="none"';

const jobs = (kid, grown, sneak) => `
  <div class="job kid b keep"><p class="jh">Kid’s Job</p><p>${kid}</p></div>
  <div class="job grown b keep"><p class="jh">Grown Up Job</p><p>${grown}</p></div>
  <div class="job sneak b keep"><p class="jh">The Sneak</p><p>${sneak}</p></div>`;

const recipe = r => `
<section class="fixed opener" ${folioless} id="k${r.id}" data-outline="${r.id}  ${r.title.replace(/’/g, "'")}" data-level="0">
  <img class="photo" src="images/${r.id}.jpg" alt="">
  <div class="band"><p class="badge">${r.id}</p><h1 class="otitle">${r.title}</h1></div>
</section>
<section class="flow recipe fit" data-recipe="${r.title}">
  <ul class="stats b">${r.stats.map(s => `<li>${nb(s)}</li>`).join('')}</ul>
  <blockquote class="headnote b"><p>${r.headnote}</p></blockquote>
  <div class="need b keep"><p class="nh">You Need</p><ul>${r.need.map(i => `<li>${nb(i)}</li>`).join('')}</ul></div>
  <p class="sub b kwn">Do This</p>
  ${r.steps.map((s, i) => `<div class="step b keep"><span class="n">${i + 1}</span><p>${nb(s)}</p></div>`).join('\n  ')}
  ${jobs(r.kid, r.grown, r.sneak)}
</section>`;

const toc = r => `<li class="b"><a href="#k${r.id}"><span class="tn">${r.id}</span><span class="tt">${r.title}</span></a></li>`;

const body = `
<section class="fixed title" ${folioless}>
  <p class="kicker">A Delicious Discipline Bonus</p>
  <hr class="short">
  <h1 class="ttl">Sneaky<br><span class="red">Healthy</span><br>Treats</h1>
  <p class="subtitle">20 Holiday Desserts to Make With Your Kids</p>
  <p class="tagline">No sugar. No flour. They will never know.</p>
  <div class="author"><p>AJ Buckley</p></div>
</section>

<section class="flow copyright">
  <div class="b cbox">
  <p class="cname">Sneaky Healthy Treats</p>
  <p>Copyright © 2026 AJ Buckley. All rights reserved. No part of this book may be reproduced, shared, or transmitted in any form without written permission from the author, except for brief quotations in a review. This digital edition is licensed for the personal use of the original purchaser.</p>
  <p>The recipes in this book are for general information only and are not medical or nutritional advice. Kids should always cook with an adult. Several recipes contain tree nuts, peanuts, coconut, dairy, and eggs. Always read labels and check for allergies.</p>
  <p>First edition, 2026 · @bornofdiscipline</p>
  </div>
</section>

<section class="flow contents" id="contents" data-outline="Contents" data-level="0">
  <h1 class="h40 b kwn">Contents</h1>
  <p class="tap b kwn">Tap any title to jump to it.</p>
  <ul class="toc">
  <li class="b plain"><a href="#note"><span class="tn"></span><span class="tt">A Note From AJ</span></a></li>
  <li class="b plain"><a href="#how"><span class="tn"></span><span class="tt">How This Works</span></a></li>
  <li class="b part kwn"><a href="#k01">Recipes 1 to 10</a></li>
  ${recipes.slice(0, 10).map(toc).join('\n  ')}
  <li class="b part kwn"><a href="#k11">Recipes 11 to 20</a></li>
  ${recipes.slice(10).map(toc).join('\n  ')}
  <li class="b plain end"><a href="#more"><span class="tn"></span><span class="tt">One More Thing</span></a></li>
  </ul>
</section>

<section class="fixed part" ${folioless} id="note" data-outline="A Note From AJ" data-level="0">
  <img class="full" src="images/NOTE.jpg" alt="">
  <div class="ptext"><p class="kicker">A note from AJ</p><h1 class="ptitle">Kids in the<br>Kitchen</h1></div>
</section>
<section class="flow essay note fit" data-recipe="A Note From AJ">
  <p class="kicker b kwn">A note from AJ</p>
  <h1 class="h36 b kwn">The Memory,<br><span class="red">Not the Meltdown</span></h1>
  <p class="lede b kwn">Some of the best moments of the whole year happen in the kitchen with my kids. Flour on the floor. Frosting on somebody’s face. An argument over who gets to lick the spoon.</p>
  <p class="b split">Here’s the thing. Those moments used to come with a sugar crash and a tantrum an hour later. I wanted the memory without the meltdown.</p>
  <p class="b split">So I built these. Twenty holiday desserts your kids will beg for. No sugar, no flour, no junk. Most are no bake, and every single one has a job a kid can do.</p>
  <p class="b split">The goal isn’t perfect. Your gingerbread house might lean. Your snowmen might look a little rough. Doesn’t matter. They get the memory. You get to feel good about what they’re eating. That’s a win for everybody.</p>
  <p class="b kwn">Health is wealth, and it starts at home.</p>
  <div class="sign b keep"><p class="sd">Stay disciplined,</p><p class="sn">AJ Buckley</p></div>
</section>

<section class="flow essay how" id="how" data-outline="How This Works" data-level="0">
  <p class="kicker b kwn">How this works</p>
  <h1 class="h40 b kwn">Three Tags,<br><span class="red">Every Recipe</span></h1>
  <p class="lede b kwn">Every recipe has three tags.</p>
  ${jobs('What the kids do. Stirring, rolling, sprinkling, shaking, decorating.', 'Anything hot, sharp, or in the microwave. That’s yours.', 'What’s really in it. Tell them after they ask for seconds. Or never. Your call.')}
  <p class="sub b kwn bys">Before You Start</p>
  <ul class="tips">
  ${[['Allergies', 'Several recipes use almond flour, peanut butter, pecans, or coconut. Check before you invite the neighbor kids.'],
     ['Sweetener', 'Use allulose or a monk fruit blend, granulated or powdered as the recipe says. For the gingerbread house icing only, use a powdered monk fruit blend made with erythritol. It dries hard. Allulose stays soft and your roof will slide off.'],
     ['Chocolate', 'Sugar free chocolate chips, the kind sweetened with stevia or monk fruit. Skip anything with maltitol on the label.'],
     ['Mess', 'There will be a mess. That’s the point.']]
    .map(([l, t]) => `<li class="b keep"><p><span class="ilab">${l}.</span> ${t}</p></li>`).join('\n  ')}
  </ul>
</section>

${recipes.map(recipe).join('\n')}

<section class="flow essay more" id="more" data-outline="One More Thing" data-level="0">
  <p class="kicker b kwn">One more thing</p>
  <h1 class="h40 b kwn">Say Yes<br><span class="red">Next Week</span></h1>
  <p class="lede b kwn">When your kids ask to make these again next week, say yes. That’s the whole point.</p>
  <p class="b kwn">Post your best kitchen chaos and tag @bornofdiscipline. Lopsided gingerbread houses welcome.</p>
  <div class="sign b keep"><p class="sd">Stay disciplined,</p><p class="sn">AJ Buckley</p></div>
  <div class="promo b keep"><p class="lab">For the Grown Ups</p><p class="ph">Delicious Discipline</p><p>The Keto Carnivore Holiday Cookbook. Twenty six holiday classics, from brown butter cookies to Christmas morning cinnamon rolls. No sugar, no flour, and nobody at the table will know.</p></div>
</section>
`;

fs.writeFileSync(path.join(here, 'book.html'), `<!doctype html><html lang="en-US"><head><meta charset="utf-8">
<title>Sneaky Healthy Treats</title><link rel="stylesheet" href="book.css">
</head><body><div id="src">${body}</div><div id="book"></div><script src="paginate.js"></script></body></html>`);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 600, height: 900 } });
page.on('console', m => console.log('[page]', m.text()));
page.on('pageerror', e => { console.error(e); process.exitCode = 1; });
await page.goto('file://' + path.join(here, 'book.html'));
await page.waitForFunction(() => window.__done === true, null, { timeout: 120000 });
const report = await page.evaluate(() => window.__report);
await page.pdf({ path: OUT, printBackground: true, preferCSSPageSize: true, tagged: true, outline: false });
await browser.close();

const outlineFile = path.join(here, 'outline.json');
fs.writeFileSync(outlineFile, JSON.stringify(report.outline));
execFileSync('python3', ['-I', path.join(here, 'outline.py'), OUT, outlineFile], { stdio: 'inherit' });
fs.rmSync(outlineFile);

fs.writeFileSync(path.join(here, 'layout-report.json'), JSON.stringify(report, null, 1));
console.log(`pages: ${report.pages}`);
for (const r of report.recipes) console.log(`${r.title.padEnd(40)} pages ${r.pages}  tight ${r.tight}  last-page fill ${r.lastFill}%`);
if (report.problems.length) { console.log('PROBLEMS:'); report.problems.forEach(p => console.log(' -', p)); process.exitCode = 1; }
console.log('wrote', OUT);
