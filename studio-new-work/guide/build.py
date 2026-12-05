"""Build the New Work editing guide PDF.

Every page is HTML written here, rendered with Playwright's Chromium and laid
on a header-only copy of a page from original.pdf, so the vector wordmark and
header match the earlier guide. pdftool.swift assembles the pages, contents
links and bookmarks.

Run from this folder:  python3 build.py
Needs: fonts/ppneuemontreal-medium.otf, fonts/ppneuemontreal-bold.otf,
fonts/futura-book.woff2 (local copies; not committed), and the site's
node_modules (Playwright) in ../../new-work-site.
"""
import json, os, subprocess
from pathlib import Path
from reportlab_pdf import GuidePdf

HERE = Path(__file__).resolve().parent
BUILD = HERE / 'build'
BUILD.mkdir(exist_ok=True)
DATE = '5 December 2026'
ORIGINAL = HERE / 'original.pdf'  # the 10 November ReportLab guide; only its header is reused
OUTPUT = HERE.parent / 'static' / 'New-Work-Visual-Editing-Guide.pdf'
PLAYWRIGHT = str(HERE.parent.parent / 'new-work-site/node_modules/playwright-core')

# ---------------------------------------------------------------- HTML kit
SHOT_W = 800  # screenshot pixel width (the Studio in the Claude browser pane)

def shot(name, left, right, top, height, width, markers=()):
    """A cropped Studio screenshot: pixels [left..right] x [top..top+height], shown `width` pt wide.
    Markers are (number, x, y) in screenshot pixels."""
    scale = width / (right - left)
    dots = ''.join(
        f'<span class="marker" style="left:{(x - left) * scale:.1f}pt;top:{(y - top) * scale:.1f}pt">{n}</span>'
        for n, x, y in markers)
    return (f'<div class="shot" style="width:{width}pt;height:{height * scale:.1f}pt"><div class="clip">'
            f'<img src="../shots/{name}.jpg" style="width:{SHOT_W * scale:.1f}pt;margin-top:{-top * scale:.1f}pt;'
            f'margin-left:{-left * scale:.1f}pt;max-width:none"></div>{dots}</div>')

def step(num, lead, body=''):
    mark = f'<span class="marker inline">{num}</span> ' if num else ''
    return f'<p class="para">{mark}<b>{lead}</b> {body}</p>'

def row(left, *text):
    return f'<div class="row">{left}<div class="text">{"".join(text)}</div></div>'

def table(*rows):
    return '<table>' + ''.join(f'<tr><td>{a}</td><td>{b}</td></tr>' for a, b in rows) + '</table>'

def tip(text):
    return f'<div class="tip">{text}</div>'

PAGES = []  # (title, html)

def page(title, body, size=24):
    PAGES.append((title, body, size))

CSS = """
@font-face { font-family: Montreal; src: url(../fonts/ppneuemontreal-medium.otf); font-weight: 400; }
@font-face { font-family: Montreal; src: url(../fonts/ppneuemontreal-bold.otf); font-weight: 700; }
@font-face { font-family: Futura; src: url(../fonts/futura-book.woff2); }
@page { size: 595.28pt 841.89pt; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: transparent; }
body { font-family: Montreal; color: #1a1a18; -webkit-font-smoothing: antialiased; }
.page { position: relative; width: 595.28pt; height: 841.89pt; overflow: hidden; break-after: page; }
.page:last-child { break-after: auto; }
h1 { position: absolute; left: 40pt; top: 96pt; font: 400 24pt/1 Futura; letter-spacing: -.005em; }
.body { position: absolute; left: 40pt; right: 40.28pt; top: 136pt; bottom: 50pt; display: flex; flex-direction: column; gap: 12pt; }
.footer { position: absolute; left: 40pt; right: 40.28pt; top: 806.6pt; display: flex; justify-content: space-between; font-size: 7.5pt; }
.para { font-size: 10pt; line-height: 14pt; }
.para b { font-weight: 700; }
.lead { font-size: 11pt; line-height: 15.5pt; }
.small { font-size: 8.8pt; line-height: 12.5pt; color: #3c3c38; }
.label { font: 700 8.5pt/1 Montreal; text-transform: uppercase; letter-spacing: .01em; }
.row { display: grid; grid-template-columns: auto 1fr; gap: 16pt; align-items: start; }
.row > .text { display: flex; flex-direction: column; gap: 7pt; }
.shot { position: relative; border-radius: 2pt; box-shadow: 0 0 0 .6pt #1a1a1826; background: #222; flex: none; }
.shot .clip { position: absolute; inset: 0; overflow: hidden; border-radius: 2pt; }
.shot img { display: block; }
.marker { position: absolute; transform: translate(-50%, -50%); width: 15pt; height: 15pt; border-radius: 50%;
  background: #f3df8b; border: .8pt solid #1a1a18; font: 700 8pt/13.4pt Montreal; text-align: center; color: #1a1a18; }
.marker.inline { position: static; display: inline-block; transform: none; margin-right: 3pt; width: 12.5pt; height: 12.5pt; font-size: 7.2pt; line-height: 11pt; vertical-align: 0; position: relative; top: -1pt; }
.callout { background: #1d1e1b; color: #f1eee6; border-radius: 3pt; padding: 12pt 14pt; display: grid; gap: 6pt; }
.callout h2 { font: 700 10pt/1.2 Montreal; }
.callout ul { list-style: none; display: grid; gap: 4pt; font-size: 9.2pt; line-height: 12.5pt; }
.callout li { padding-left: 14pt; position: relative; }
.callout li::before { content: ''; position: absolute; left: 0; top: 2pt; width: 8pt; height: 8pt; border: 1pt solid #f3df8b; border-radius: 1.5pt; }
.callout .small { color: #c9c5b9; }
.tip { border-left: 2pt solid #f3df8b; padding: 2pt 0 2pt 9pt; font-size: 9.3pt; line-height: 13pt; }
.flow { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6pt; }
.flow div { border: .8pt solid #1a1a1840; border-radius: 3pt; padding: 8pt 9pt 9pt; }
.flow b { display: block; font: 400 15pt/1 Futura; margin-bottom: 5pt; }
.flow span { font-size: 9pt; line-height: 12pt; display: block; }
.flow .hot { background: #f3df8b; border-color: #f3df8b; }
table { width: 100%; border-collapse: collapse; font-size: 9pt; line-height: 12pt; }
td { border-top: .6pt solid #1a1a1830; padding: 4pt 8pt 4pt 0; vertical-align: top; }
td:first-child { font-weight: 700; width: 30%; }
/* contents */
.toc { display: grid; grid-template-columns: 1fr 1fr; gap: 10pt 18pt; }
.toc a { color: inherit; text-decoration: none; display: grid; gap: 3pt; border-top: .8pt solid #1a1a18; padding-top: 6pt; }
.toc b { font: 400 15pt/1.1 Futura; display: flex; justify-content: space-between; }
.toc span { font-size: 9pt; line-height: 12pt; color: #3c3c38; }
.toc a.hot { background: #f3df8b; border: 0; border-radius: 3pt; padding: 9pt 10pt; }
.strip { display: flex; gap: 8.6pt; align-items: flex-start; }
"""

# ---------------------------------------------------------------- pages
# The Studio column in the screenshots: 0-400 sidebar, a document from 62
# (Work page and other single pages) or 125 (a Project opened from the board).
DOC = 62
PROJ = 125

page('00 / Start here', f'''
  <p class="lead">The Studio is where you edit the New Work website. Everything lives in the list on the left; open an item and its page opens beside it.</p>
  {row(shot('overview', 0, 400, 60, 400, 196, [(1, 12, 138), (2, 12, 189), (3, 12, 234), (4, 12, 278), (5, 12, 329)]),
      table(('<span class="marker inline">1</span> Overview', 'Where you start: what is waiting, and the website’s update status.'),
            ('<span class="marker inline">2</span> Work page', 'The homepage: gallery, opening splash, ticker, behind the scenes and reel.'),
            ('<span class="marker inline">3</span> Projects', 'Every Project as a picture board. Each holds its photos, films and page.'),
            ('<span class="marker inline">4</span> Asset library', 'Every photo and film in one place, for finding things. Logos and the sharing picture sit apart under Brand files.'),
            ('<span class="marker inline">5</span> Contact, Footer, Brand', 'The Contact page, the footer, and logos, menu and search text.')))}
  {row(shot('todo', 425, 760, 120, 470, 170),
      '<div class="label">To do</div>',
      step('', 'Overview lists what is waiting:', 'Projects and pages with changes to publish, and pictures that still need a description. Click one to open it.'),
      '<div class="label" style="margin-top:6pt">How editing works</div>',
      '<div class="flow"><div><b>1</b><span>Edit. Changes save by themselves as a draft. Drafts are never on the website.</span></div>'
      '<div class="hot"><b>2</b><span>Publish, at the bottom right of whatever you changed.</span></div>'
      '<div><b>3</b><span>The website updates within about 15 minutes.</span></div></div>',
      tip('Nothing you type is lost: a draft waits until you publish it. Publishing goes straight to the website; there is no separate approval step.'))}
''')

page('01 / Projects', f'''
  <p class="lead">Every piece of work is a <b>Project</b>: its title and client, its photos and films, a cover, and its own page.</p>
  {row(shot('board', 410, 790, 60, 640, 215, [(1, 418, 162), (2, 418, 216), (3, 418, 360), (4, 418, 620)]),
      step(1, 'Find a Project', 'by typing part of its title or client.'),
      step(2, 'New project', 'starts a Project. Type its Title, then click <b>Generate</b> under Slug for its web address.'),
      step(3, 'The board has three columns,', 'one for each state of a Project’s page:'),
      table(('Not launched yet', 'Its gallery tiles open a pop-up of their photo or film. Build the page meanwhile. Every new Project starts here.'),
            ('Live', 'Its gallery tiles open the Project page.'),
            ('Hidden', 'The page works for anyone with the link, but is off the homepage and search.')),
      step(4, 'Click a card', 'to open the Project beside the board. Each card shows its client and who looks after it. Drag a card to another column to change its page, then Publish the Project.'),
      '<p class="small">A badge on a card means it has changes waiting to be published.</p>')}
  <div class="callout">
    <h2>A Project is on the website once it is published and has</h2>
    <ul>
      <li>a Title and at least one Type of work;</li>
      <li>a Cover picture with a description;</li>
      <li>at least one photo or film, each with a description;</li>
      <li>once Live: a Page layout and at least one picture section.</li>
    </ul>
    <p class="small">You do not need to remember this: the panel at the top of each Project says what is missing, with a button to the right tab.</p>
  </div>
''')

page('1.1 / Project details', f'''
  {row(shot('project-top', PROJ, 790, 125, 560, 265, [(1, 129, 454), (2, 129, 621)]),
      step(1, 'The panel at the top', 'says whether the Project is on the website, how many homepage tiles show it, and what is still missing. Its buttons open the right place.'),
      step(2, 'The tabs', 'hold everything else, in the order you need them: Project details, Photos &amp; films, Cover, Project page, Credits, and Search &amp; sharing.'),
      tip('A small sketch beside some fields shows where they appear on the website.'))}
  <div class="label">Project details</div>
  {table(('Title', 'The Project’s name on its page and on the board.'),
         ('Slug', 'The web address, for example <i>/work/down-the-line</i>. Click Generate. Once set it is hidden, so shared links keep working.'),
         ('Client', 'The brand, shown on the homepage train board. Use a placeholder such as “Client 07” until it is confirmed; never a person’s name.'),
         ('Year', 'Optional.'),
         ('Type of work', 'Tick at least one: Film, Photography, Campaign, Animation or BTS.'),
         ('Project page', 'Not launched yet, Live, or Hidden (page 1.4). The same as dragging its card on the board.'),
         ('Owner', 'Who looks after the Project: Oliver, Michael or Collective. Shown on the board only.'),
         ('Role', 'What New Work did, for example “Director, Editor”.'),
         ('Short description', 'One short paragraph under the title on the Project page, up to about 90 words.'))}
''')

page('1.2 / Photos &amp; films', f'''
  <p class="lead">Add and arrange a Project’s photos and films on its <b>Photos &amp; films</b> tab. One you cannot place yet can wait in <b>Asset library → Not in a Project</b>.</p>
  {row(shot('photos', PROJ, 790, 280, 510, 265, [(1, 129, 362), (2, 688, 334), (3, 129, 700), (4, 129, 440)]),
      step(1, 'Drop photos onto the box,', 'or click <b>Add photos</b>. Each becomes part of this Project.'),
      step(2, 'Add film', 'opens a new film beside the Project. Paste its Vimeo or YouTube link, then click <b>Use the film’s own still</b> for its poster.'),
      step(3, 'Describe every picture', 'in the box under it: what someone would see. A tile outlined in yellow still needs one.'),
      step(4, 'Drag tiles to reorder.', 'The first, marked <b>Opening image</b>, opens the Project page.'))}
  {row('<div style="display:grid;gap:8pt">' + shot('asset', 160, 790, 150, 580, 190) + shot('asset-describe', 160, 790, 220, 590, 190) + '</div>',
      step('', 'Click a tile to open it', 'beside the Project, with the picture first.'),
      table(('Description', 'What the picture shows, for people who cannot see it. Required.'),
            ('Decorative', 'Only when the picture adds nothing the nearby text does not already say.'),
            ('Title', 'For finding it in the Studio. Not shown on the website.'),
            ('Project', 'Optional. Its gallery tile opens this Project; with none yet, the tile opens a pop-up.'),
            ('Client label', 'Optional. The client the homepage shows for this tile; leave empty for none.'),
            ('Hidden page', 'A page of its own to share by link, even if it is in no gallery. The link shows once it is on.'),
            ('Caption &amp; credit', 'An optional caption under its pop-up, and a credit.')),
      tip('When you publish the Project, its finished photos and films publish with it: the button reads <b>Publish with 3 photos and films</b>.'))}
''')

page('1.3 / Cover and Project page', f'''
  {row(shot('cover', PROJ, 790, 190, 500, 215),
      step('', 'Cover.', 'The cover picture stands for the Project at the foot of other Project pages and in the footer. Use the crop button to set its focus, and write a <b>Cover description</b>.'),
      '<p class="small">The homepage tiles show the photos you choose in the Front gallery (section 02), not the cover.</p>')}
  {row(shot('page', PROJ, 790, 170, 600, 215, [(1, 129, 300), (2, 129, 630)]),
      step(1, 'Page layout.', '<b>Video</b> opens on the film; <b>Photo</b> opens on a lead photograph. The opening picture is the first of Photos &amp; films.'),
      step(2, 'Project page sections.', 'The strip shows the page in order, with its pictures. A page shows the opening picture plus up to six more; pictures past that are faded.'))}
  {row(shot('sections', PROJ, 790, 250, 300, 215, [(3, 335, 258)]),
      step(3, 'Add item…', 'adds a section. Drag a section by its dotted handle to move it; its ··· menu removes it.'),
      table(('Hero image / video', 'A large lead picture or film.'),
            ('Full-bleed / Contained', 'One picture, edge to edge or inset.'),
            ('Image pair / grid', 'Two or more pictures together.'),
            ('Video / Short muted loop', 'A film in the page, or a silent loop.'),
            ('Text note / Caption', 'A short paragraph, or a caption.')),
      '<p class="small">A picture section chooses from this Project’s own photos and films, so add them on the Photos &amp; films tab first.</p>')}
''')

page('1.4 / Publish, launch and edit', f'''
  {step('', 'Publish.', 'Click <b>Publish</b> at the bottom right of the Project. Its finished photos and films publish with it. If Publish is greyed out, a tab with a red mark has a required field to fill in.')}
  {step('', 'Put it on the homepage.', 'Add one of its photos or films to the Front gallery (section 02) and publish the Work page.')}
  {step('', 'Launch its page.', 'When the page is ready, drag its card into <b>Live</b> on the Projects board (or set Project page to Live) and Publish. Every gallery tile of the Project now opens its page.')}
  {step('', 'Share it quietly.', 'Choose <b>Hidden</b>: the page works at <i>ben-keller.github.io/newwork/work/</i> plus its slug, but is not on the homepage or in search. A single photo or film can have a hidden page too: turn on its <b>Hidden page</b> switch and copy the link shown.')}
  {step('', 'Edit later.', 'Open it from <b>Projects</b>, change what you need and Publish. To take work off the homepage, remove its tile from the Front gallery. To take a Project offline, choose <b>Unpublish</b> from the menu beside Publish.')}
  <div class="label" style="margin-top:6pt">Not showing up?</div>
  {table(('Not on the website at all', 'Read the panel at the top of the Project: it lists what is missing.'),
         ('Publish is greyed out', 'A required field is empty. Look for a red mark on a tab, or the warning sign at the top right.'),
         ('Changes not there yet', 'Wait about 15 minutes and refresh. Check everything you changed was published: the Overview’s To do list shows anything waiting.'),
         ('Not on the homepage', 'Add one of its photos to the Front gallery, inside the number shown, and publish the Work page.'),
         ('Fewer pictures than added', 'A page shows its opening picture plus six more. Drag the ones you want higher.'))}
''')

page('02 / Homepage gallery', f'''
  <p class="lead">Open <b>Work page</b>. It opens on <b>Front gallery</b>, the grid of tiles on the homepage.</p>
  {row(shot('gallery', DOC, 790, 255, 555, 250, [(1, 66, 348), (2, 66, 430)]),
      step(1, 'The count', 'shows how many tiles are on the homepage. Change it in <b>Gallery tiles shown</b> above; multiples of four fill whole rows.'),
      step(2, 'Drag tiles to reorder.', 'Click <b>Add item</b> below the grid to add a photo or film.'))}
  {row(shot('reserve', DOC, 790, 355, 455, 240),
      step('', 'Reserve.', 'Tiles past the number shown wait, dimmed and dashed. Drag one up into the homepage to use it, or drag a homepage tile down to rest it. Nothing is deleted.'))}
  {row(shot('tile', DOC, 790, 195, 560, 240),
      step('', 'Click a tile', 'to edit its Project right there: title, client, Project page and layout. Changes are the same as editing the Project itself. <b>Open full project</b> opens everything else.'),
      step('', 'Not sure of the Project yet?', 'A photo or film can go in the gallery without one: its tile opens a pop-up showing the <b>Client</b> you type on the tile. Find these in <b>Asset library → Not in a Project</b>, and choose a Project when you know.'),
      tip('Publish the Work page after changing the gallery. If you changed a Project from a tile, publish that Project too.'))}
''')

page('03 / Splash, ticker and reel', f'''
  {row(shot('splash', DOC, 790, 195, 615, 232),
      '<div class="label">Opening splash</div>',
      step('', 'The silent loop inside the opening New Work lettering.', 'Upload a <b>Splash video</b> (MP4 or WebM, 5–15 seconds, up to 20 MB) and a <b>Splash still image</b> from it. Leave both empty for the automatic choice.'))}
  {row(shot('ticker', DOC, 790, 195, 600, 232),
      '<div class="label">Homepage ticker</div>',
      step('', 'Short lines that take turns with the city clocks.', 'Type a message in each row; drag to reorder. Under <b>City clocks</b>, choose the cities; their local times show between the messages.'))}
  {row(shot('reel', DOC, 790, 195, 615, 232),
      '<div class="label">Reel</div>',
      step('', 'The film player on the homepage.', 'Paste the public Vimeo link (not the /manage/ address). Click <b>Replace with the film’s own still</b> for its poster, or upload one.'),
      tip('Publish the Work page after any of these.'))}
''')

page('04 / Behind the scenes', f'''
  <p class="lead">Open <b>Work page &gt; Behind the scenes</b>: the pinboard of photographs and sketches on the homepage.</p>
  {row(shot('bts', DOC, 790, 185, 625, 270, [(1, 66, 224), (2, 66, 364), (3, 66, 540)]),
      step(1, 'Show Behind the scenes.', 'Turn off to hide the whole section. Its photos are kept.'),
      step(2, 'BTS photos shown', 'sets how many photos the pinboard shows.'),
      step(3, 'Pinboard photographs.', 'Click <b>Add item</b> to pin a photo or film still. Drag to reorder; photos past the number shown wait, dimmed. Open one to give it its own caption.'))}
  {row(shot('bts-art', DOC, 790, 225, 545, 270, [(4, 66, 242), (5, 66, 662)]),
      step(4, 'Pinboard artwork.', 'Sketches pinned between the photos, such as the storyboard. Open one to choose which photo it follows, its size and tilt, or to hide it.'),
      step(5, 'Section heading', 'and an optional small caption beneath it. A first word of “Behind” is drawn in outline.'),
      tip('Publish the Work page to update the pinboard.'))}
''')

page('05 / Contact, footer and brand', f'''
  {row(shot('contact', DOC, 790, 425, 270, 262),
      '<div class="label">Contact page</div>',
      step('', 'Contact details', 'holds the heading, introduction and public email. <b>Enquiry form</b> holds the thank-you message and the Formspree address that delivers enquiries; leave the address empty to show only the email.'))}
  {row(shot('footer', DOC, 790, 175, 530, 262),
      '<div class="label">Footer</div>',
      step('', 'Callout &amp; ticker', 'is the invitation line and the footer’s own messages.'),
      step('', 'Client logos.', 'Drag to reorder. Open a logo to replace its artwork and choose the Project it opens.'),
      step('', 'Legal line', 'is the copyright text; the year is added for you.'))}
  {row(shot('brand', DOC, 790, 305, 505, 262),
      '<div class="label">Brand &amp; navigation</div>',
      step('', 'Brand', 'holds the logos (each shown as it looks) and the two-line header description.'),
      step('', 'Navigation', 'is the menu: edit labels, drag to reorder, or switch a link off.'),
      step('', 'SEO defaults', 'is the search title, description and share image used by any page without its own.'))}
''')

page('06 / Publish and check', f'''
  {step('', '6.1 Publish what you changed.', 'Each Project, page or picture has its own Publish button at the bottom right. Publishing a Project also publishes its finished photos and films.')}
  {shot('workpage-top', DOC, 790, 818, 42, 360)}
  {step('', '6.2 Watch for “Website updating…”.', 'The badge beside Publish shows until your change is live, usually within 15 minutes. The Overview shows when the website last updated.')}
  {step('', '6.3 Check the website.', 'Open <i>ben-keller.github.io/newwork/</i> (or <b>Open website</b> on the Overview), refresh, and try anything you changed.')}
  {step('', '6.4 Search and sharing.', 'The Work page, Contact page and each Project have a <b>Search &amp; sharing</b> tab for the title and description in search results and the picture shown when the page is shared. Leave them empty to use the page’s own title and description.')}
  <div class="callout">
    <h2>If something looks wrong</h2>
    <ul>
      <li>Check the Overview’s <b>To do</b> list for anything still to publish.</li>
      <li>A warning sign at the top right of a page lists anything to fix.</li>
      <li>Wait 15 minutes, then refresh the website.</li>
      <li>Still not right after an hour? Contact Ben.</li>
    </ul>
  </div>
''')

TOTAL = len(PAGES) + 1

def contents():
    entries = [
        ('00 Start here', 'The Studio, the To do list and how publishing works.', 2, False),
        ('01 Projects', 'Add a Project, its photos and films, its page, and launch it.', 3, True),
        ('1.1 Project details', 'The checklist panel, the tabs and each detail.', 4, False),
        ('1.2 Photos &amp; films', 'Drop in photos, add films, describe and order them.', 5, False),
        ('1.3 Cover and Project page', 'The cover, the page layout and its sections.', 6, False),
        ('1.4 Publish, launch and edit', 'Going live, sharing by link, and fixes.', 7, False),
        ('02 Homepage gallery', 'Choose, order and rest the homepage tiles.', 8, False),
        ('03 Splash, ticker and reel', 'The opening loop, the ticker and the reel.', 9, False),
        ('04 Behind the scenes', 'The pinboard of photographs and sketches.', 10, False),
        ('05 Contact, footer and brand', 'Contact details, footer, logos and menu.', 11, False),
        ('06 Publish and check', 'Seeing your changes on the website.', 12, False),
    ]
    toc = ''.join(f'<a data-page="{n}" class="{"hot" if hot else ""}"><b><span>{t}</span><span>{n}</span></b><span>{d}</span></a>'
                  for t, d, n, hot in entries)
    strip = ''.join((shot('board', 412, 790, 340, 342, 166), shot('gallery', 80, 760, 262, 614, 166), shot('photos', 140, 772, 290, 571, 166)))
    body = f'''
      <h1 style="position:static;font-size:30pt;margin-bottom:4pt">Editing guide</h1>
      <p class="lead">How to update the New Work website in the Studio. Start with <b>00 Start here</b>; each section stands on its own.</p>
      <div class="strip">{strip}</div>
      <div class="toc">{toc}</div>'''
    return f'<section class="page"><div class="body" style="top:96pt;gap:14pt">{body}</div>{footer(1)}</section>'

def footer(n):
    return f'<div class="footer"><span>New Work / Editing guide / {DATE}</span><span>{n} / {TOTAL}</span></div>'

def write_html():
    sections = [contents()] + [
        f'<section class="page"><h1 style="font-size:{size}pt">{title}</h1><div class="body">{body}</div>{footer(i + 2)}</section>'
        for i, (title, body, size) in enumerate(PAGES)]
    (BUILD / 'guide.html').write_text(f'<!doctype html><meta charset="utf-8"><style>{CSS}</style>' + ''.join(sections))

# ---------------------------------------------------------------- render + compose
def header_page():
    """A copy of an original page with only the wordmark and header left."""
    pdf = GuidePdf(ORIGINAL)
    s = pdf.stream(4)
    cut = s.index(b'(03 / Project pages) Tj T* ET')
    s = s[:cut].rsplit(b'BT ', 1)[0]
    s += b'\nQ\n' * (s.count(b'\nq') - s.count(b'\nQ'))
    pdf.write(BUILD / 'header.pdf', {4: s})

RENDER = """
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  await page.goto(`file://${__dirname}/guide.html`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every(i => i.complete));
  // Contents links, in points (1pt = 96/72 px).
  const links = await page.evaluate(() => {
    const k = 72 / 96; const first = document.querySelector('.page').getBoundingClientRect();
    return [...document.querySelectorAll('.toc a')].map((a) => {
      const r = a.getBoundingClientRect();
      return { page: 0, rect: [(r.left - first.left) * k, (r.top - first.top) * k, r.width * k, r.height * k], target: +a.dataset.page - 1 };
    });
  });
  require('fs').writeFileSync(`${__dirname}/links.json`, JSON.stringify(links));
  await page.pdf({ path: `${__dirname}/guide.pdf`, width: '8.26778in', height: '11.69292in', printBackground: true, preferCSSPageSize: true });
  await browser.close();
})();
"""

def render():
    (BUILD / 'render.cjs').write_text(RENDER)
    subprocess.run(['node', str(BUILD / 'render.cjs')], check=True, env={**os.environ, 'PLAYWRIGHT_CORE': PLAYWRIGHT})

def compose():
    header, guide = str(BUILD / 'header.pdf'), str(BUILD / 'guide.pdf')
    pages = [{'base': header, 'page': 5, 'overlay': guide, 'overlayPage': i + 1} for i in range(TOTAL)]
    outline = [('Contents', 1)] + [(title.replace('&amp;', '&').replace('&gt;', '>'), i + 2) for i, (title, _, _) in enumerate(PAGES)]
    links = json.loads((BUILD / 'links.json').read_text())
    plan = {'pages': pages, 'outline': [{'label': l, 'page': n - 1} for l, n in outline], 'links': links}
    (BUILD / 'plan.json').write_text(json.dumps(plan))
    subprocess.run(['swift', str(HERE / 'pdftool.swift'), 'compose', str(BUILD / 'plan.json'), str(OUTPUT)], check=True)

if __name__ == '__main__':
    write_html()
    header_page()
    render()
    compose()
    # Studio Overview shows the contents page as the guide's cover (640x906 WebP).
    subprocess.run(['swift', str(HERE / 'pdftool.swift'), 'png', str(OUTPUT), '1', str(BUILD / 'p1.png')], check=True)
    subprocess.run(['node', str(HERE / 'cover.cjs'), str(HERE.parent / 'static' / 'editing-guide-cover.webp')], check=True,
                   env={**os.environ, 'PLAYWRIGHT_CORE': PLAYWRIGHT})
    print('wrote', OUTPUT, TOTAL, 'pages')
