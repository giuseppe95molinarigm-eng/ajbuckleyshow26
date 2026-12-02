# Delicious Discipline, mobile PDF: revision 2 (December 2026)

The PDF here replaces `Delicious_Discipline_Mobile.pdf` dated 13 Nov 2026. It addresses the proofreading notes from AJ and Ashleigh.

| Note | What changed |
|---|---|
| 1. "BACK TO CONTENTS" in the book | Removed everywhere. The links in the Contents page and the PDF bookmarks still work. |
| 2. Pages that were blank apart from the page number or "BACK TO CONTENTS" (for example the old page 83) | Gone. The build checks every page and stops if one is empty. |
| 2. Large empty space after The Reveal | Where The Reveal was alone on its own page, the steps and The Reveal now share a page. 25 of the 27 recipes now take exactly two text pages after the photo. |
| 4. Ingredient lists split across pages (old pages 68, 82 and 106) | Every ingredient list is now one unbreakable block. An independent check confirms that all 27 lists sit whole on one page. |

The book now has 106 pages instead of 121.

## How the pages are fitted

A recipe that does not fit on two text pages is set slightly tighter, up to four small steps. The steps reduce spacing and line height. The type size never changes. A tighter step is used only when it saves a page or closes a large gap.

Two recipes still need three text pages, because the opening notes and the ingredient list together are taller than one page:

- *The Reveal Mac and Cheese*
- *Ghostfacer Garlic Knots*

On those two, the ingredient list starts the second page. The alternative would be to split the list.

## Text

The text is unchanged. A character-by-character comparison against the 13 Nov PDF finds no differences apart from the removed "Back to contents".

## Rebuild

```sh
NODE_PATH=$(npm root -g) node build.mjs
```

- **Requires:** Playwright with Chromium, and Python 3 with `pypdf`, which is used for the bookmarks.
- **Inputs:**
  - `source/`: recipe text, from the Kindle EPUB
  - `images/`: photographs, extracted at 300 ppi from the previous PDF
  - `fonts/`: Barlow, Barlow Condensed and Big Shoulders Display, all under the SIL OFL
- **Output:** the build prints how many pages each recipe takes and how tightly it was set. It writes `layout-report.json` and exits with an error if any page is empty, any block overflows its page, or "Back to contents" appears anywhere.
