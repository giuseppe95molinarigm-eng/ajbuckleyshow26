// Delicious Discipline, mobile PDF (4.5 x 8 in), revision 2.
// Builds book.html from the recipe sources and front/back matter below, paginates it in
// Chromium (paginate.js) and writes the PDF.
//
//   NODE_PATH=$(npm root -g) node build.mjs
//
// Pagination rules (client revision, Dec 2026):
//   - no "Back to contents" anywhere
//   - no page that is blank apart from a folio
//   - every ingredient list stays whole on one page
//   - a recipe that would end on a near-empty page is set tighter so it closes on fewer pages
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || path.join(here, 'Delicious_Discipline_Mobile.pdf');

// ---------- recipe sources ----------
const pick = (s, re) => { const m = s.match(re); return m ? m[1].trim() : ''; };
const all = (s, re) => [...s.matchAll(re)].map(m => m[1].trim());

function parseRecipe(file) {
  const x = fs.readFileSync(path.join(here, 'source', file), 'utf8').replace(/\s*\n\s*/g, ' ');
  const tags = pick(x, /<div class="tags">(.*?)<\/div>/);
  const tagItems = [...tags.matchAll(/<p( class="swap")?>\s*<span class="lab">(.*?)<\/span>\s*<br\/>(.*?)<\/p>/g)]
    .map(m => ({ swap: !!m[1], label: m[2].trim(), text: m[3].trim() }));
  const tagNote = pick(tags, /<p><em>(.*?)<\/em><\/p>/);
  if (tagNote) tagItems.push({ note: tagNote });
  return {
    file,
    num: pick(x, /<p class="num">(.*?)<\/p>/),
    title: pick(x, /<h1[^>]*>(.*?)<\/h1>/),
    meta: pick(x, /<p class="meta">(.*?)<\/p>/),
    stats: pick(x, /<p class="stats">(.*?)<\/p>/).split(' · '),
    tags: tagItems,
    headnote: pick(x, /<div class="headnote">\s*<p>(.*?)<\/p>/),
    need: all(pick(x, /<ul class="need">(.*?)<\/ul>/), /<li>(.*?)<\/li>/g),
    steps: all(pick(x, /<ol class="steps">(.*?)<\/ol>/), /<li>(.*?)<\/li>/g),
    whip: (() => { const w = pick(x, /<div class="whip">(.*?)<\/div>/); if (!w) return null;
      const m = w.match(/<span class="lab">(.*?)<\/span>\s*<br\/>(.*?)<\/p>/); return { label: m[1].trim(), text: m[2].trim() }; })(),
    reveal: pick(x, /<div class="reveal">\s*<h3>The Reveal<\/h3>\s*<p>(.*?)<\/p>/),
  };
}

// Keep numbers with their units and avoid one-word last lines in short blocks.
const nb = s => s
  .replace(/(\d) (\d\/\d)/g, '$1 $2')
  .replace(/(\d) by (\d)/g, '$1 by $2');

const recipeIds = Array.from({ length: 26 }, (_, i) => String(i + 1).padStart(2, '0'));
const recipes = Object.fromEntries(recipeIds.map(id => [id, parseRecipe(`r${id}.xhtml`)]));
recipes.HOUSE = parseRecipe('house.xhtml');

// ---------- templates ----------
const folioless = 'data-folio="none"';

function opener(id, r) {
  const label = r.num.startsWith('Bonus') ? 'Bonus' : r.num.replace(/^.*Recipe /, 'Recipe ');
  const mark = label === 'Bonus' ? r.title : `${r.file.slice(1, 3)}  ${r.title.replace(/’/g, "'")}`;
  return `<section class="fixed opener" ${folioless} id="${r.file.replace('.xhtml', '')}" data-outline="${mark}" data-level="1">
  <img class="photo" src="images/${id}.jpg" alt="">
  <div class="band"><p class="olabel">${label}</p><h1 class="otitle">${r.title}</h1></div>
</section>`;
}

function recipeBody(r) {
  const tags = r.tags.map(t => t.note ? `<p class="tnote">${t.note}</p>` : t.swap
    ? `<div class="swap"><p class="lab">${t.label}</p><p>${t.text}</p></div>`
    : `<div class="tag"><p class="lab">${t.label}</p><p>${t.text}</p></div>`).join('');
  return `<section class="flow recipe" data-recipe="${r.title}">
  <p class="meta b">${r.meta}</p>
  <ul class="stats b">${r.stats.map(s => `<li>${nb(s)}</li>`).join('')}</ul>
  <div class="tags b">${tags}</div>
  <blockquote class="headnote b"><p>${r.headnote}</p></blockquote>
  <div class="need b keep" data-check="ingredients"><p class="nh">You Need</p><ul>${r.need.map(i => `<li>${nb(i)}</li>`).join('')}</ul></div>
  <p class="sub b kwn">Do This</p>
  ${r.steps.map((s, i) => `<div class="step b keep"><span class="n">${i + 1}</span><p>${nb(s)}</p></div>`).join('\n  ')}
  ${r.whip ? `<div class="note b keep"><p class="lab">${r.whip.label}</p><p>${nb(r.whip.text)}</p></div>` : ''}
  ${r.reveal ? `<div class="reveal b keep"><p class="rh">The Reveal</p><p>${nb(r.reveal)}</p></div>` : ''}
</section>`;
}

const recipe = id => opener(id, recipes[id]) + '\n' + recipeBody(recipes[id]);

function partOpener(img, kicker, title, id) {
  const mark = kicker === 'Bonus' ? 'Bonus: ' + title.replace(/<br>/g, ' ') : `${kicker}: ${title.replace(/<br>/g, ' ')}`;
  return `<section class="fixed part" ${folioless} id="${id}" data-outline="${mark}" data-level="0">
  <img class="full" src="images/${img}.jpg" alt="">
  <div class="ptext"><p class="kicker">${kicker}</p><h1 class="ptitle">${title}</h1></div>
</section>`;
}

const tocEntry = (n, id) => `<li class="b"><a href="#r${id}"><span class="tn">${n}</span><span class="tt">${recipes[id].title}</span></a><small>${replaces[id]}</small></li>`;
const replaces = {
  '01': 'chocolate chip cookies', '02': 'frosted cut out sugar cookies', '03': 'snickerdoodles', '04': 'gingerbread men',
  '05': 'pecan snowballs', '06': 'chocolate fudge', '07': 'no bake cheesecake', '08': 'pecan pie', '09': 'peppermint bark',
  '10': 'pumpkin pie', '11': 'deviled eggs', '12': 'sausage balls', '13': 'bacon wrapped poppers', '14': 'pigs in a blanket',
  '15': 'buffalo chicken dip', '16': 'cocktail meatballs', '17': 'hot crab dip', '18': 'baked mac and cheese',
  '19': 'sausage stuffing', '20': 'mashed potatoes', '21': 'dinner rolls', '22': 'garlic knots', '23': 'soft pretzels',
  '24': 'cheddar biscuits', '25': 'cinnamon rolls', '26': 'bagels',
};
for (const k in replaces) replaces[k] = 'Replaces: ' + replaces[k];

const ids = (a, b) => recipeIds.slice(a - 1, b);

const body = `
<section class="fixed title" ${folioless}>
  <p class="kicker">The Keto Carnivore Holiday Cookbook</p>
  <hr class="short">
  <h1 class="ttl">Delicious<br><span class="acc">Discipline</span></h1>
  <p class="subtitle">An Actor’s Cheat Code to Eat Everything You Love and Stay Lean</p>
  <div class="author"><p>AJ Buckley</p></div>
</section>

<section class="flow copyright">
  <div class="b cbox">
  <p class="cname">Delicious Discipline</p>
  <p>Copyright © 2026 AJ Buckley. All rights reserved. No part of this book may be reproduced, shared, or transmitted in any form without written permission from the author, except for brief quotations in a review. This digital edition is licensed for the personal use of the original purchaser.</p>
  <p>The recipes and information in this book are for general information only and are not medical or nutritional advice. Talk to your doctor before making major changes to how you eat, especially if you are pregnant, nursing, or managing a medical condition. Several recipes contain tree nuts, dairy, and eggs. Always read labels.</p>
  <p>First edition, 2026 · @bornofdiscipline</p>
  </div>
</section>

<section class="flow contents" id="contents" data-outline="Contents" data-level="0">
  <h1 class="h40 b kwn">Contents</h1>
  <p class="glance b kwn">Twenty six recipes in three parts: 10 desserts, 10 dishes to bring to the party, and 6 breads. Then the Hot Chocolate Bar as a bonus.</p>
  <p class="tap b kwn">Tap any title to jump to it.</p>
  <ul class="toc">
  <li class="b plain"><a href="#health"><span class="tn"></span><span class="tt">Health Is Wealth</span></a></li>
  <li class="b plain"><a href="#how"><span class="tn"></span><span class="tt">How This Book Works</span></a></li>
  <li class="b part kwn"><a href="#part1">Part One · Desserts</a></li>
  ${ids(1, 10).map(id => tocEntry(id, id)).join('\n  ')}
  <li class="b part kwn"><a href="#part2">Part Two · Bring It to the Party</a></li>
  ${ids(11, 20).map(id => tocEntry(id, id)).join('\n  ')}
  <li class="b part kwn"><a href="#part3">Part Three · Breads</a></li>
  ${ids(21, 26).map(id => tocEntry(id, id)).join('\n  ')}
  <li class="b part bonus kwn"><a href="#bonus">Bonus</a></li>
  <li class="b plain"><a href="#bonus"><span class="tn"></span><span class="tt">The Hot Chocolate Bar</span></a></li>
  <li class="b plain"><a href="#bye"><span class="tn"></span><span class="tt">Before You Go</span></a></li>
  </ul>
</section>

<section class="flow essay" id="health" data-outline="Health Is Wealth" data-level="0">
  <p class="kicker b kwn">A note from AJ</p>
  <h1 class="h46 b kwn">Health Is<br><span class="acc">Wealth.</span></h1>
  <p class="lede b kwn">Let me tell you how I eat over the holidays.</p>
  <p class="b split">I spend most of the year getting ready for the next role. Training, eating clean, staying camera ready. Then December hits and every table in America turns into a minefield. Cookies at the office. Trays at every party. Pie for breakfast.</p>
  <p class="b split">Here’s my problem. Some years I’m back on camera in January. Some years I’m filming straight through. I can’t take my foot off the gas. But I’m not going to sit in the corner with a plate of celery while my family celebrates, either. I’ve tried white knuckling it. It doesn’t work.</p>
  <p class="b split">So I built a cheat code.</p>
  <p class="b split">Every recipe in this book is keto and carnivore. Meat, eggs, butter, cream, and cheese do the heavy lifting. And every one of them tastes like the thing you grew up on. The cookies. The mac and cheese. The cinnamon rolls on Christmas morning. Nobody at your table will know the difference until you tell them.</p>
  <p class="b split">Think about it. We work all year. We burn the candle at both ends. Then at the end of the year, we pour gasoline on the inflammation. Six straight weeks of sugar and flour, and we wonder why January feels like starting over from zero. Let’s change that.</p>
  <p class="b split">Health is wealth. The greatest gift we get every year is our health, and being present for the people we love. You need air in your own lungs, 100% for yourself, before you can be 100% for your kids, your spouse, and your community.</p>
  <p class="b split">This is not a diet. This is a lifestyle. Put God first. Get your mind right. Erase the doubt, and your body will follow.</p>
  <p class="b split">Motivation is garbage. It shows up when it wants to and leaves when you need it most. Discipline is what gets you through. Consistency and discipline go hand in hand.</p>
  <p class="b split">Nothing happens overnight. Rome wasn’t built in a day. Stop looking for the quick fix.</p>
  <p class="b kwn last2">So take a deep breath. It’s going to be OK. Eat until you’re full, and then stop. And enjoy every bite, because this food is delicious.</p>
  <div class="sign b keep"><p class="sd">Stay disciplined,</p><p class="sn">AJ Buckley</p></div>
</section>

<section class="flow essay how" id="how" data-outline="How This Book Works" data-level="0">
  <p class="kicker b kwn">Before you start</p>
  <h1 class="h40 b kwn">How This<br>Book Works</h1>
  <p class="b"><span class="ilab">Keto carnivore, my way</span> Animal foods lead in every recipe: meat, eggs, butter, cream, and cheese. Keto ingredients step in only where a dish needs them, like almond flour in a cookie or cauliflower in the mac. Under every title you’ll see the carnivore base and the keto assist. Where a clean swap exists, I’ll tell you how to go full carnivore.</p>
  <p class="b"><span class="ilab">The Reveal</span> This is the whole game. You bring the dish. You say nothing. You wait until somebody goes back for seconds and tells you it’s the best thing on the table. Then you tell them what’s in it. Every recipe ends with a Reveal: how to carry it, how to serve it, and the line to drop. When you pull one off, post it and tag @bornofdiscipline. I want to see it.</p>
  <p class="b"><span class="ilab">The names</span> A few of these recipes are named after guys I’ve played over 25 years on camera. If you know, you know.</p>
  <h2 class="sub b kwn pagestart-ok">Kitchen Rules</h2>
  <ol class="rules">
  ${['Seven ingredients max, not counting salt, pepper, and water.',
     'Five steps max. If a college kid or a grandma can’t nail it the first time, it’s not in this book.',
     'Regular grocery store ingredients. Almond flour is the only flour.',
     'No sugar, no grains, no gluten, no starch.',
     'Sweetener means allulose or a monk fruit blend. Granulated for baking, powdered for icing and anything no bake, brown style where the recipe says so.',
     'Most baking powder hides cornstarch. Buy one labeled grain free, or mix 1 part baking soda with 2 parts cream of tartar.',
     'Read the label on sausage, bacon, hot sauce, and dressing. Sugar hides there.']
    .map((t, i) => `<li class="b keep"><span class="n">0${i + 1}</span><p>${t}</p></li>`).join('\n  ')}
  </ol>
</section>

${partOpener('OP1', 'Part One', 'Desserts', 'part1')}
<section class="flow essay">
  <p class="kicker b kwn">Part One</p>
  <p class="h1 h34 b kwn">Desserts</p>
  <p class="lede b kwn">Let’s start with the hard part. Dessert is where most people fall off over the holidays, and I get it. It’s everywhere you look. So I didn’t take dessert away. I fixed it.</p>
  <p class="b">Ten desserts, cookies to icing. The cream cheese icing in <a class="xref" href="#r02">recipe 2</a> is the house icing. It goes on the sugar cookies, the gingerbread, and the cinnamon rolls.</p>
</section>
${ids(1, 10).map(recipe).join('\n')}

${partOpener('OP2', 'Part Two', 'Bring It to<br>the Party', 'part2')}
<section class="flow essay">
  <p class="kicker b kwn">Part Two</p>
  <p class="h1 h34 b kwn">Bring It to the Party</p>
  <p class="lede b kwn">Somebody always says, “Just bring a tray.” This is that chapter. When you walk into a party with one of these, you’re not the guy eating salad in the corner. You’re the one everybody’s asking for the recipe.</p>
  <p class="b">Ten dishes. Seven finger foods and dips, then the three sides every Thanksgiving and Christmas table expects.</p>
</section>
${ids(11, 20).map(recipe).join('\n')}

${partOpener('OP3', 'Part Three', 'Breads', 'part3')}
<section class="flow essay">
  <p class="kicker b kwn">Part Three</p>
  <p class="h1 h34 b kwn">Breads</p>
  <p class="lede b kwn">Bread was the hardest thing for me to give up. So I didn’t. I rebuilt it.</p>
  <p class="b">Six breads, no flour, no grains. Four of them come from one cheese dough. Three things make that dough work: bagged low moisture mozzarella, wet hands, and a full minute of kneading. If the dough stiffens up while you shape it, microwave it 15 seconds.</p>
</section>
${ids(21, 26).map(recipe).join('\n')}

${partOpener('BONUS', 'Bonus', 'The Hot<br>Chocolate<br>Bar', 'bonus')}
<section class="flow essay">
  <p class="lede b kwn">Cold night. Kids in pajamas. A pot on the stove. That’s Christmas to me.</p>
  <p class="b">One pot, seven mugs. Make the House pot, then turn it into any flavor in the lineup. Cream, cocoa, and real melted chocolate do the work, so there is no sugar and nothing thin or watery about it.</p>
  <ul class="toc mini">
    <li class="b plain"><a href="#house"><span class="tn">01</span><span class="tt">The House Hot Chocolate</span></a></li>
    <li class="b plain"><a href="#lineup"><span class="tn">02</span><span class="tt">The Lineup: Seven Mugs</span></a></li>
    <li class="b plain"><a href="#mix"><span class="tn">03</span><span class="tt">The Mix: Jar It and Gift It</span></a></li>
  </ul>
</section>
${opener('HOUSE', recipes.HOUSE).replace('id="house"', 'id="house"')}
${recipeBody(recipes.HOUSE)}

<section class="flow essay lineup" id="lineup" data-outline="The Lineup" data-level="1">
  <p class="kicker b kwn">One pot, seven mugs</p>
  <h1 class="h40 b kwn">The Lineup</h1>
  <p class="intro b kwn">Make the House pot, then turn it into any flavor below.</p>
  ${[['The House', 'Nothing. Start here.'],
     ['The Buckley', 'Brown 2 tablespoons butter in the pan first, until it smells nutty, then build the House pot right on top of it. Flaky salt over the whipped cream.'],
     ['The Sonny', 'Add 1 teaspoon cinnamon and 1/8 teaspoon cayenne with the cocoa. Texas heat. Go to 1/4 teaspoon if you’re brave.'],
     ['The Ghost', 'White hot chocolate. Leave out the cocoa and the dark chips. Melt 3/4 cup sugar free white chocolate chips into the water and cream, and taste before you add any sweetener.'],
     ['Candy Cane Patrol', 'Stir in 1/2 teaspoon peppermint extract with the vanilla. Crushed sugar free peppermints on top.'],
     ['The 0500', 'Swap the water for strong brewed coffee. Built for early call times.'],
     ['The Carnivore Cut', 'The richest mug and the closest to carnivore. Whisk 2 egg yolks in a bowl, slowly whisk in a ladle of the hot chocolate, then pour it all back into the pot. Stir over low heat 2 minutes, until it coats a spoon. Do not let it boil. A pinch of nutmeg makes it drink like eggnog.']]
    .map(([h, t]) => `<div class="mug b keep"><p class="mh">${h}</p><p>${t}</p></div>`).join('\n  ')}
</section>

<section class="flow essay mix" id="mix" data-outline="The Mix" data-level="1">
  <p class="kicker b kwn">Jar it and gift it</p>
  <h1 class="h40 b kwn">The Mix</h1>
  <p class="b">Shake these together in a quart jar: 1 cup unsweetened cocoa powder, 1 cup powdered sweetener, 1 cup sugar free dark chocolate chips chopped fine, and 1 teaspoon salt. One jar makes about 16 mugs.</p>
  <div class="tagnote b keep"><p class="lab">Write this on the tag</p><p>“Heat 1/2 cup water and 1/2 cup heavy cream until steaming. Whisk in 3 tablespoons of mix.”</p></div>
  <div class="reveal b keep"><p class="rh">The Reveal</p><p>Keep the pot on warm in a slow cooker with mugs, a bowl of whipped cream, cinnamon, and crushed peppermints next to it. When the kids ask for a second mug, the answer is yes. Tell the parents after: <strong>“Cream and cocoa. No sugar in the pot.”</strong></p></div>
</section>

<section class="flow essay" id="bye" data-outline="Before You Go" data-level="0">
  <p class="kicker b kwn">Before you go</p>
  <h1 class="h40 b kwn">That’s the<br><span class="acc">Cheat Code.</span></h1>
  <p class="lede b kwn">You made it through the holidays without white knuckling a single meal. You ate the cookies. You brought the tray. You had the cinnamon rolls on Christmas morning. And you’re walking into January ahead, not behind.</p>
  <p class="b">That’s the cheat code. It was never about willpower. It’s about discipline, and a kitchen full of food that’s actually good for you.</p>
  <p class="b kwn">Health is wealth. Take care of yourself first, so you can show up for everyone else.</p>
  <div class="sign b keep"><p class="sd">Stay disciplined,</p><p class="sn">AJ Buckley</p></div>
</section>

<section class="flow essay more">
  <p class="kicker b kwn">Keep going</p>
  <h1 class="h40 b kwn">More From<br>AJ Buckley</h1>
  <div class="promo b keep"><p class="lab">Get the kids in the kitchen</p><p class="ph">Sneaky Healthy Treats</p><p class="pi">20 Holiday Desserts to Make With Your Kids</p><p>Gingerbread houses, hot cocoa bombs, cookie dough bites, and more. No sugar, no flour, and they’ll never know it’s healthy.</p></div>
  <div class="promo b keep"><p class="lab">Ready for January?</p><p class="ph">Camera Ready</p><p>The 7 day meal plan I run before every role. Same food, same discipline, built for the rest of the year.</p></div>
  <div class="promo b keep"><p class="lab">Show me your Reveal</p><p class="ph">@bornofdiscipline</p><p>Pull one off, post it, and tag it.</p></div>
</section>
`;

const html = `<!doctype html><html lang="en-US"><head><meta charset="utf-8">
<title>Delicious Discipline</title>
<link rel="stylesheet" href="book.css">
</head><body><div id="src">${body}</div><div id="book"></div>
<script src="paginate.js"></script></body></html>`;
fs.writeFileSync(path.join(here, 'book.html'), html);

// ---------- paginate + print ----------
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
const { execFileSync } = await import('node:child_process');
execFileSync('python3', ['-I', path.join(here, 'outline.py'), OUT, outlineFile], { stdio: 'inherit' });
fs.rmSync(outlineFile);
fs.writeFileSync(path.join(here, 'layout-report.json'), JSON.stringify(report, null, 1));
console.log(`pages: ${report.pages}`);
for (const r of report.recipes) console.log(`${r.title.padEnd(52)} pages ${r.pages}  tight ${r.tight}  last-page fill ${r.lastFill}%`);
if (report.problems.length) { console.log('PROBLEMS:'); report.problems.forEach(p => console.log(' -', p)); process.exitCode = 1; }
console.log('wrote', OUT);
