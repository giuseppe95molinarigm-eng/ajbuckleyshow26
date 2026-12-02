# Sneaky Healthy Treats, mobile PDF: revision 2 (December 2026)

The PDF here replaces `Sneaky_Healthy_Treats_Mobile.pdf` dated 13 Nov 2026. It addresses the proofreading notes from AJ and Ashleigh. It uses the same engine as `../delicious-discipline` (`paginate.js`, `outline.py`).

## What changed

| Note | What changed |
|---|---|
| 1. "BACK TO CONTENTS" in the book | Removed everywhere. The links in the Contents page and the PDF bookmarks still work. The "recipe 6" reference in Dirt Cups is now a working link. |
| 2. Pages that were blank apart from the page number or "BACK TO CONTENTS" | Gone. The build checks every page and stops if one is empty. |
| 2. Large empty space at the end of recipes | The gingerbread house no longer ends on a page holding only The Sneak. Every recipe now takes exactly two text pages after the photo, with Kid's Job, Grown Up Job and The Sneak on the second page. |
| 3. "Stay disciplined, AJ Buckley" alone on page 7 | The note is set slightly tighter, so it and the signature now fit on one page (page 6). |
| 4. Ingredient lists split across pages | Every ingredient list is now one unbreakable block. An independent check confirms that all 20 lists sit whole on one page. |

The book now has 69 pages instead of 71.

The text is unchanged. A character-by-character comparison against the 13 Nov PDF finds no differences apart from the removed "Back to contents".

## Paperback interior

`Sneaky_Healthy_Treats_Paperback_Interior.pdf` was checked and needed no changes:

- it has no "Back to contents"
- the signature is on the same page as the note
- each recipe, including its ingredient list and the three tags, sits on one page

## Rebuild

```sh
NODE_PATH=$(npm root -g) node build.mjs
```

- **Inputs:**
  - `source/`: recipe text, from the Kindle EPUB
  - `images/`: photographs, extracted at 300 ppi from the previous PDF
  - `fonts/`: Barlow, Barlow Condensed and Big Shoulders Display, all under the SIL OFL
