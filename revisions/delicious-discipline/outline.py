"""Writes the PDF bookmarks (two levels, same structure as the previous edition)."""
import json, sys
import pypdf
pdf, marks = sys.argv[1], json.load(open(sys.argv[2]))
r = pypdf.PdfReader(pdf)
w = pypdf.PdfWriter(clone_from=r)
parent = None
for m in marks:
    if m['level'] == 0:
        parent = w.add_outline_item(m['title'], m['page'])
    else:
        w.add_outline_item(m['title'], m['page'], parent=parent)
w.add_metadata({'/Title': 'Delicious Discipline', '/Author': 'AJ Buckley', '/Creator': 'AJ Buckley', '/Producer': 'Born of Discipline',
                '/Subject': 'The Keto Carnivore Holiday Cookbook. An Actor’s Cheat Code to Eat Everything You Love and Stay Lean',
                '/Keywords': 'keto, carnivore, holiday, cookbook, grain free, sugar free, AJ Buckley'})
w.page_mode = '/UseOutlines'
with open(pdf, 'wb') as f:
    w.write(f)
