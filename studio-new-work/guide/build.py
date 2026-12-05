"""Build the New Work editing guide PDF.

New pages (contents and the 01 Projects chapter) are written here as HTML and
rendered with Playwright's Chromium; they sit on a header-only copy of an
original page, so the vector wordmark and header match. The other sections
reuse the original ReportLab pages, with their text edited in the content
streams (numbering, dates, retired wording) so nothing stale stays in the
text layer. pdftool.swift assembles the result with bookmarks and links.

Run from this folder:  python3 build.py
Needs: fonts/ppneuemontreal-medium.otf, fonts/ppneuemontreal-bold.otf,
fonts/futura-book.woff2 (local copies; not committed), and the site's
node_modules (Playwright) in ../../new-work-site.
"""
import json, re, subprocess
from pathlib import Path
from reportlab_pdf import GuidePdf

HERE = Path(__file__).resolve().parent
BUILD = HERE / 'build'
BUILD.mkdir(exist_ok=True)
DATE = '5 December 2026'
ORIGINAL = HERE / 'original.pdf'  # the 10 November ReportLab guide (git cc700bb)
OUTPUT = HERE.parent / 'static' / 'New-Work-Visual-Editing-Guide.pdf'

# ---------------------------------------------------------------- page plan
# Original pages kept (1-based) and where they land in the new guide.
KEPT = {2: 2, 3: 11, 4: 12, 6: 13, 7: 14, 8: 15, 9: 16, 10: 17, 11: 18}
TOTAL = 18
CHAPTER_START = 3  # 01 Projects occupies pages 3-10

# ---------------------------------------------------------------- HTML kit
SHOT_W = 767  # screenshot pixel width (the Studio pane)

def shot(name, top, height, width, left=0, right=SHOT_W, markers=(), cls=''):
    """A cropped Studio screenshot: pixel box [left..right] x [top..top+height], shown `width` pt wide.
    Markers are (number, x, y) in screenshot pixels; place them just left of the label they point at."""
    scale = width / (right - left)
    h = height * scale
    dots = ''.join(
        f'<span class="marker" style="left:{(x - left) * scale:.1f}pt;top:{(y - top) * scale:.1f}pt">{n}</span>'
        for n, x, y in markers)
    return (f'<div class="shot {cls}" style="width:{width}pt;height:{h:.1f}pt"><div class="clip">'
            f'<img src="../shots/{name}.jpg" style="width:{SHOT_W * scale:.1f}pt;margin-top:{-top * scale:.1f}pt;margin-left:{-left * scale:.1f}pt;max-width:none"></div>{dots}</div>')

def step(num, lead, body):
    return f'<p class="para"><b>{num} {lead}</b> {body}</p>'

def label(text):
    return f'<div class="label">{text}</div>'

def footer(n):
    return f'<div class="footer"><span>New Work / Editing guide / {DATE}</span><span>{n} / {TOTAL}</span></div>'

def page(n, title, body, title_size=24):
    return (f'<section class="page"><h1 style="font-size:{title_size}pt">{title}</h1>'
            f'<div class="body">{body}</div>{footer(n)}</section>')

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
.body { position: absolute; left: 40pt; right: 40.28pt; top: 140pt; bottom: 52pt; display: flex; flex-direction: column; gap: 11pt; }
.footer { position: absolute; left: 40pt; right: 40.28pt; top: 806.6pt; display: flex; justify-content: space-between; font-size: 7.5pt; }
.para { font-size: 10.5pt; line-height: 14.5pt; }
.para b { font-weight: 700; }
.small { font-size: 9pt; line-height: 13pt; color: #3c3c38; }
.label { font: 700 8.5pt/1 Montreal; text-transform: uppercase; letter-spacing: .01em; }
.row { display: grid; grid-template-columns: auto 1fr; gap: 16pt; align-items: start; }
.row > .text { display: flex; flex-direction: column; gap: 8pt; }
.shots { display: flex; gap: 10pt; align-items: flex-start; }
.shot { position: relative; border-radius: 2pt; box-shadow: 0 0 0 .6pt #1a1a1826; background: #f1efe8; flex: none; }
.shot .clip { position: absolute; inset: 0; overflow: hidden; border-radius: 2pt; }
.shot img { display: block; }
.marker { position: absolute; transform: translate(-50%, -50%); width: 15pt; height: 15pt; border-radius: 50%;
  background: #f3df8b; border: .8pt solid #1a1a18; font: 700 8pt/13.4pt Montreal; text-align: center; color: #1a1a18; }
.marker.inline { position: static; display: inline-block; transform: none; margin-left: 3pt; vertical-align: -3pt; }
.callout { background: #1d1e1b; color: #f1eee6; border-radius: 3pt; padding: 13pt 15pt; display: grid; gap: 7pt; }
.callout h2 { font: 700 10.5pt/1.2 Montreal; }
.callout ul { list-style: none; display: grid; gap: 4.5pt; font-size: 9.5pt; line-height: 12.5pt; }
.callout li { padding-left: 15pt; position: relative; }
.callout li::before { content: ''; position: absolute; left: 0; top: 2pt; width: 8pt; height: 8pt; border: 1pt solid #f3df8b; border-radius: 1.5pt; }
.callout .small { color: #c9c5b9; }
.tip { border-left: 2pt solid #f3df8b; padding: 2pt 0 2pt 9pt; font-size: 9.5pt; line-height: 13pt; }
.flow { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6pt; }
.flow div { border: .8pt solid #1a1a1840; border-radius: 3pt; padding: 7pt 8pt 8pt; min-height: 50pt; }
.flow b { display: block; font: 400 15pt/1 Futura; margin-bottom: 4pt; }
.flow span { font-size: 8.8pt; line-height: 11.5pt; display: block; }
.flow .hot { background: #f3df8b; border-color: #f3df8b; }
table { width: 100%; border-collapse: collapse; font-size: 9.2pt; line-height: 12pt; }
td { border-top: .6pt solid #1a1a1830; padding: 4.5pt 8pt 4.5pt 0; vertical-align: top; }
td:first-child { font-weight: 700; width: 30%; }
.mock { background: #f6f4ee; border: .6pt solid #d9d5c8; border-radius: 3pt; padding: 10pt 12pt; font: 400 9pt/12.5pt Montreal; }
.mock .warn { background: #f8efcc; border-radius: 2pt; padding: 8pt 10pt; display: grid; gap: 3pt; }
.mock .warn b { font-weight: 700; }
/* contents */
.toc-hero { display: grid; grid-template-columns: 1fr 1fr; gap: 12pt; background: #f3df8b; border-radius: 4pt; padding: 14pt; }
.toc-hero h2 { font: 400 22pt/1 Futura; margin-bottom: 6pt; grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: baseline; }
.toc-hero h2 small { font: 700 9pt Montreal; }
.toc-hero p { font-size: 9.5pt; line-height: 13pt; grid-column: 1 / -1; }
.toc-hero ol { list-style: none; display: grid; gap: 3pt; font-size: 9.2pt; line-height: 12pt; }
.toc-hero ol li { display: flex; justify-content: space-between; border-top: .6pt solid #1a1a1830; padding-top: 3pt; }
.toc-hero img { width: 100%; border-radius: 2pt; display: block; }
.toc-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14pt 12pt; }
.toc-grid a { color: inherit; text-decoration: none; display: grid; gap: 5pt; }
.toc-grid b { font: 700 9.5pt Montreal; display: flex; justify-content: space-between; }
.toc-grid img { width: 100%; aspect-ratio: 496 / 250; object-fit: cover; border-radius: 2pt; display: block; }
"""

def contents():
    sub = [
        ('1.1 Start a Project', 4), ('1.2 Project details', 5), ('1.3 Add its Assets', 6),
        ('1.4 Work-page card', 7), ('1.5 Project page sections', 8), ('1.6 Credits, search & sharing', 9),
        ('1.7 Approve and publish', 9), ('1.8 Show it or share it', 10), ('1.9 Edit a Project later', 10),
        ('1.10 Not showing up?', 10),
    ]
    items = ''.join(f'<li><span>{t}</span><span>{p}</span></li>' for t, p in sub)
    tiles = [
        ('00 Overview', 2, 'thumbs/overview.png'), ('02 Opening splash', 11, 'thumbs/splash.png'),
        ('03 Homepage gallery', 12, 'thumbs/gallery.png'), ('04 Homepage reel', 13, 'thumbs/reel.png'),
        ('05 Behind the scenes', 14, 'thumbs/bts.png'), ('06 Contact, text and logos', 16, '../shots/24-contact-site.png" style="object-position:left top'),
        ('07 Publish and check', 18, 'thumbs/publish.png'),
    ]
    grid = ''.join(f'<a><b><span>{t}</span><span>{p}</span></b><img src="{img}"></a>' for t, p, img in tiles)
    body = f'''
      <div class="toc-hero">
        <h2><span>01 Projects</span><small>Start here · page 3</small></h2>
        <p>How to add a Project, edit it and publish it to the website, in the order the Studio asks for.</p>
        <ol>{items}</ol>
        <div><img src="thumbs/projectpage.png"><img src="../shots/03-details-top.jpg" style="margin-top:8pt;height:120pt;object-fit:cover;object-position:top"></div>
      </div>
      <div class="label" style="margin-top:6pt">Everything else</div>
      <div class="toc-grid">{grid}</div>'''
    return (f'<section class="page"><div class="body" style="top:96pt">{body}</div>{footer(1)}</section>')

def chapter():
    p = CHAPTER_START
    pages = []
    F = 157  # left edge of a document form in the Studio screenshots
    # ---- 3: overview of the workflow
    pages.append(page(p, '01 / Projects', f'''
      <p class="para">Every piece of work on the website is a <b>Project</b>. A Project brings together its title, client and description, its photos and films (called <b>Assets</b>), and the layout of its page. Follow these steps in order the first time; each one has its own page.</p>
      <div class="flow">
        <div class="hot"><b>1.1</b><span>Start a Project from the Feature, Video or Photo starter</span></div>
        <div><b>1.2</b><span>Fill in Project details</span></div>
        <div><b>1.3</b><span>Add its photos and films as Assets, and publish them</span></div>
        <div><b>1.4</b><span>Choose the Work-page card cover</span></div>
        <div><b>1.5</b><span>Build the Project page from sections</span></div>
        <div><b>1.6</b><span>Add credits, search &amp; sharing</span></div>
        <div><b>1.7</b><span>Approve for website, then Publish</span></div>
        <div class="hot"><b>1.8</b><span>Put it on the homepage, or share it by link</span></div>
      </div>
      <div class="callout">
        <h2>A Project appears on the website only when all of these are true</h2>
        <ul>
          <li>It is set to <b>Approved for website</b> and has been <b>published</b>.</li>
          <li>It has a <b>Title</b>, a URL <b>Slug</b> and at least one <b>Output type</b>.</li>
          <li>Its <b>Work-page card</b> has a cover image with a description.</li>
          <li>At least one <b>Asset</b> is linked to it, and every linked Asset is <b>published</b> and complete (media plus a description). One unfinished Asset hides the whole Project.</li>
          <li>For a Video or Photo project, its <b>Project page</b> has at least one image or video section. A Feature project has no page, so it skips this.</li>
        </ul>
        <p class="small">Sanity checks these for you. A checklist at the top of each Project lists what is still missing, with a button that opens the right tab. It turns green once the Project is ready.</p>
      </div>
      <div class="row">
        {shot('00-projects', 100, 320, 300, 0, 700, [(1, 0, 244), (2, 0, 281), (3, 0, 207)])}
        <div class="text">
          <div class="label">Where things live in Sanity</div>
          {step('1', 'Projects', 'holds every Project, in three lists: <b>In progress</b>, <b>Approved for website</b>, and <b>Live on the website</b> (approved and published).')}
          {step('2', 'Asset library', 'holds the photos and films. <b>By project</b> lists each Project’s Assets.')}
          {step('3', 'Work page', 'controls the homepage, including the <b>Front gallery</b>.')}
          <div class="tip"><b>Publish</b> makes your saved changes available to the website; edits save automatically as drafts until then. <b>Approved for website</b> is the Editorial status inside the Project that says it is ready to be shown. A Project needs both.</div>
        </div>
      </div>
    '''))
    p += 1
    # ---- 4: start
    pages.append(page(p, '1.1 / Start a Project', f'''
      <div class="row">
        {shot('01-new-menu', 52, 320, 240, 0, 360, [(1, 192, 54), (2, 0, 192)])}
        <div class="text">
          {step('1', 'Click + at the top of Sanity.', 'It sits next to <b>New Work</b>.')}
          {step('2', 'Choose Feature project, Video project or Photo project.', '<b>Feature</b> is the default: each photo or film opens as a pop-up from the gallery, with no page to build. <b>Video</b> opens a page on a film; <b>Photo</b> opens one on a lead photograph. You can switch later under Page template.')}
          <p class="small">The other three options create single Assets. For a Project’s own photos and films, use the steps in 1.3 instead, so they are linked automatically.</p>
        </div>
      </div>
      <div class="row">
        {shot('03-details-top', 160, 600, 285, F, SHOT_W, [(3, F, 680), (4, F, 546), (5, F, 368)])}
        <div class="text">
          {step('3', 'Type the Title,', 'then click <b>Generate</b> under <b>Slug</b>. The slug is the page address, for example <i>/work/down-the-line</i>. Check it now: once set it is hidden, so links you share keep working.')}
          {step('4', 'Work through the tabs.', '<b>Project details</b>, <b>Work-page card</b>, <b>Project page</b>, <b>Credits</b>, <b>Approval &amp; publishing</b> and <b>Search &amp; sharing</b>. A Feature project has no page, so it shows no Project page or Credits tab. The next pages take them in order.')}
          {step('5', 'Read the checklist.', 'The card at the top lists what still keeps this Project off the website, with buttons that open the right tab. It turns green when the Project is ready.')}
          <div class="tip">Everything saves automatically as a draft. Find it again under <b>Projects &gt; In progress</b>. Nothing appears on the website until you approve and publish it (1.7).</div>
        </div>
      </div>
    '''))
    p += 1
    # ---- 5: details
    pages.append(page(p, '1.2 / Project details', f'''
      <div class="row">
        <div style="display:grid;gap:10pt">
          {shot('05-template-hidden', 212, 588, 255, F, SHOT_W, [(1, F, 453), (2, F, 705)])}
          {shot('06-role-description', 255, 330, 255, F, SHOT_W)}
        </div>
        <table>
          <tr><td>Client / commissioner</td><td>The client or brand. It is the label on the homepage train board when someone points at this Project. In a Feature Project, an Asset’s own <b>Client label</b> replaces it for that card. Use a numbered placeholder such as “Client 07” until the name is confirmed; never a person’s name.</td></tr>
          <tr><td>Year</td><td>Optional.</td></tr>
          <tr><td>Output types</td><td>Tick at least one: Film, Photography, Campaign, Animation or BTS. Required.</td></tr>
          <tr><td>Page template <span class="marker inline">1</span></td><td><b>Feature</b> (the default) has no page: clicking its gallery card brings that photo or film forward over the darkened gallery, and clicking outside closes it. <b>Video</b> opens a page on the film, then a few stills. <b>Photo</b> opens a page on a lead photograph and the photographs form the page. Click a card to choose. There is no size or layout switch: pictures size themselves to their shape.</td></tr>
          <tr><td>Hidden page <span class="marker inline">2</span></td><td>Leave off for normal work. Turn on to share a Project by link only (see 1.8).</td></tr>
          <tr><td>Role</td><td>What New Work did, for example “Director, Editor”.</td></tr>
          <tr><td>Short description</td><td>Shown under the title on the Project page. Aim for 12–90 words; more than 160 is blocked. Keep it brief.</td></tr>
        </table>
      </div>
    '''))
    p += 1
    # ---- 6: assets
    pages.append(page(p, '1.3 / Add the Project’s Assets', f'''
      <p class="para">An <b>Asset</b> is one photo or film in the library. Every Project needs at least one, linked to it and published. The Asset numbered lowest becomes the opening image or film of the Project page.</p>
      <div class="row">
        {shot('19-project-assets', 105, 420, 285, 105, SHOT_W, [(1, 105, 421), (2, 742, 123)])}
        <div class="text">
          {step('1', 'Open Asset library &gt; By project', 'and choose your Project.')}
          {step('2', 'Click + above Project assets.', 'Choose <b>Image for this project</b> or <b>Film or short loop for this project</b>. The Project link is filled in for you.')}
          {step('3', 'Add the media.', '<b>Image:</b> upload it under Image. <b>Film:</b> add a <b>Video poster</b> still and paste the <b>Vimeo or YouTube URL</b> (unlisted Vimeo links work), or upload a short silent loop. In a Feature Project, add a <b>Client label</b> if this card should name its own client. The Asset title is only for finding it in the Studio.')}
        </div>
      </div>
      <div class="row">
        {shot('21-asset-usage', 385, 320, 285, 209, SHOT_W, [(4, 209, 498)])}
        <div class="text">
          {step('4', 'Describe it.', 'In <b>Usage &amp; credits</b>, write an <b>Accessibility description</b>: what someone would see. Only switch on <b>Decorative asset</b> if the picture adds nothing.')}
        </div>
      </div>
      <div class="row">
        {shot('22-asset-project', 425, 335, 285, 157, SHOT_W, [(5, 157, 631)])}
        <div class="text">
          {step('5', 'Set Order within project.', '<b>0</b> is the opening image or film of the Project page. Other Assets appear on the page only when you add them as sections (1.5). Any Asset can also be chosen for the homepage gallery (1.8).')}
          {step('6', 'Click Publish on each Asset.', 'An unpublished or incomplete Asset keeps the whole Project off the website. To move an Asset to another Project, change its <b>Project</b>; the Studio warns if an old Project page still shows it, and will not publish a Work-page Asset without a published Project.')}
        </div>
      </div>
    '''))
    p += 1
    # ---- 7: card
    pages.append(page(p, '1.4 / Work-page card', f'''
      <p class="para">The <b>Work-page card</b> is the Project’s own cover. It appears in the next and previous Project links and in the footer’s client-logo previews. The homepage tile itself shows the Asset you choose in the Front gallery (1.8).</p>
      <div class="row">
        {shot('07-card-top', 470, 330, 250, F, SHOT_W, [(1, F, 592)])}
        <div class="text">{step('1', 'Poster.', 'Upload or select the cover still. Required. Use the crop tool on the image to frame it.')}</div>
      </div>
      <div class="row">
        {shot('08-card-alt', 325, 400, 250, F, SHOT_W, [(2, F, 342), (3, F, 611)])}
        <div class="text">
          {step('2', 'Poster alt text.', 'Describe the image in a sentence. Required unless it only repeats the Project title.')}
          {step('3', 'Hosted preview video (optional).', 'A silent 3–8 second clip for the footer’s client-logo previews. Add a Preview poster override only if the clip’s first frame is not a good still.')}
        </div>
      </div>
      <div class="row">
        <div style="display:grid;gap:8pt">
          {shot('10-card-crop', 580, 120, 250, F, SHOT_W, [(4, F, 596)])}
        </div>
        <div class="text">
          {step('4', 'Crop tab.', 'Leave <b>Card ratio</b> on <b>Portrait — 4:5</b>; the homepage shows every card at 4:5. Skip the mobile poster: phones use the same cover image.')}
        </div>
      </div>
    '''))
    p += 1
    # ---- 8: page sections
    pages.append(page(p, '1.5 / Project page sections', f'''
      <p class="para">The Project page opens with the lowest-numbered Asset (1.3). Below it, build the page from <b>sections</b>. It shows the opening image or film plus <b>up to six more</b> images or films, then the credits and the next Project. Extra sections stay saved but are not shown.</p>
      <div class="row">
        {shot('12-section-types', 215, 425, 150, 349, 563)}
        <div class="text">
          {step('1', 'Open the Project page tab and click Add item…,', 'then choose a section type:')}
          <table>
            <tr><td>Hero image / video</td><td>A large lead picture or film.</td></tr>
            <tr><td>Full-bleed image</td><td>Edge to edge across the page.</td></tr>
            <tr><td>Contained image</td><td>Inset, with a width and alignment.</td></tr>
            <tr><td>Image pair</td><td>Two side by side, with a shared caption.</td></tr>
            <tr><td>Image grid</td><td>Several images together.</td></tr>
            <tr><td>Video</td><td>A Vimeo or YouTube film in the page.</td></tr>
            <tr><td>Short muted loop</td><td>A silent looping clip.</td></tr>
            <tr><td>Text note / Caption</td><td>A short paragraph, or a caption for the media beside it.</td></tr>
          </table>
        </div>
      </div>
      <div class="row">
        {shot('13-hero-video', 230, 300, 270, 169, 755, [(2, 169, 383)])}
        <div class="text">
          {step('2', 'Fill in the section.', 'Choose <b>Image from asset library</b> or <b>Video from asset library</b> to reuse an Asset, or upload or paste a link directly. Describe every image.')}
          {step('3', 'Arrange the page.', 'Drag a section’s dotted handle to reorder. Use its ··· menu to duplicate or remove it.')}
        </div>
      </div>
    '''))
    p += 1
    # ---- 9: credits + publish
    pages.append(page(p, '1.6 – 1.7 / Credits and publishing', f'''
      <div class="row">
        {shot('14-credits', 395, 400, 240, F, SHOT_W)}
        <div class="text">
          {step('1.6', 'Credits (Video and Photo projects).', '<b>Contributors</b> (name and role), <b>Credits</b> (a label and value, for example “Director — Oliver Hamilton”) and <b>What we did</b> appear at the bottom of the Project page exactly as entered.')}
          {step('', 'Search &amp; sharing.', 'Optional. Leave the meta title and description empty to use the Project title and short description.')}
        </div>
      </div>
      <div class="row">
        <div style="display:grid;gap:8pt">
          {shot('15-approval', 665, 160, 240, F, SHOT_W, [(1, F, 796)])}
          {shot('15-approval', 915, 40, 240, F, SHOT_W, [(2, 625, 935)])}
        </div>
        <div class="text">
          {step('1.7', 'Approve.', 'In <b>Approval &amp; publishing</b>, choose <b>Approved for website</b>.')}
          {step('', 'Check what is missing.', 'The checklist at the top of the Project lists anything still to do; its buttons open the right tab. A red mark on a tab means a required field; Publish stays greyed out until it is fixed.')}
          {step('', 'Publish.', 'Click <b>Publish</b> at the bottom right, and publish its Assets too. The website updates within about 15 minutes (section 07).')}
        </div>
      </div>
      <div class="row" style="align-items:center">
        {shot('03-details-top', 345, 165, 285, F, SHOT_W)}
        <p class="small">The checklist at the top of a Project. Its buttons open the tab where each item is done, and it turns green once everything is in place.</p>
      </div>
    ''', title_size=22))
    p += 1
    # ---- 10: show, edit, troubleshoot
    pages.append(page(p, '1.8 – 1.10 / Show, edit and check', f'''
      <div class="row">
        {shot('23-front-gallery', 205, 395, 250, 90, SHOT_W, [(1, 350, 581)])}
        <div class="text">
          {step('1.8', 'Put it on the homepage.', 'Open <b>Work page &gt; Front gallery</b>, click <b>Add item</b> and choose one of the Project’s Assets. Drag it into place and Publish the Work page. Only entries up to <b>Gallery tiles shown</b> (16) appear; later ones are dimmed and marked <b>Not shown</b>. A Feature project can only be opened from the gallery, so add its Assets here.')}
          {step('', 'Or share it by link only.', 'Turn on <b>Hidden page</b> in Project details, approve and publish. The page lives at <i>ben-keller.github.io/newwork/work/</i> plus its slug, and stays off the homepage, next/previous links and search engines.')}
        </div>
      </div>
      {step('1.9', 'Edit a Project later.', 'Open <b>Projects &gt; Approved for website</b>, change what you need and Publish. Replace a photo or film in <b>Asset library &gt; By project</b>, then publish that Asset. To take work off the homepage, remove its Front gallery item and publish the Work page; the Project stays. To take a Project offline, set its Editorial status back to <b>In progress</b> and Publish.')}
      <div class="label" style="margin-top:2pt">1.10 Not showing up?</div>
      <table>
        <tr><td>Not on the website at all</td><td>Read the checklist at the top of the Project. Usually an Asset is unpublished or missing its description, the cover has no description, or a Video or Photo project has no image or video section.</td></tr>
        <tr><td>Publish is greyed out</td><td>A required field is empty. Look for a red mark on a tab, or open the ! panel at the top right.</td></tr>
        <tr><td>Changes not visible yet</td><td>Wait about 15 minutes and refresh. Check that every changed Asset, Project and page was published.</td></tr>
        <tr><td>Not on the homepage</td><td>Add one of its Assets to the Front gallery and publish the Work page. Check Hidden page is off.</td></tr>
        <tr><td>Fewer pictures than added</td><td>Pages show the opening image plus six more. Drag the ones you want to the top.</td></tr>
      </table>
    '''))
    return pages

def contact_overlay():
    # Replaces the stale Contact screenshot on the original 06 page.
    return ('<section class="page"><div style="position:absolute;left:40pt;top:154pt;width:515.28pt;height:181pt;'
            'background:#f2f0e8;overflow:hidden;border-radius:1pt">'
            '<img src="../shots/24-contact-site.png" style="width:515.28pt;display:block;margin-top:-6pt">'
            '<span class="marker" style="left:309pt;top:85pt">1</span></div></section>')

def overlay_box(top, height, inner):
    """Covers a stale screenshot on an original page; same column as the page text."""
    return (f'<section class="page"><div style="position:absolute;left:40pt;top:{top}pt;width:515.28pt;'
            f'height:{height}pt;background:#f2f0e8;overflow:hidden">{inner}</div></section>')

def overview_overlay():
    # 00 / Overview: the Studio's start page, with Work page, Projects and Asset library numbered.
    return overlay_box(218, 204, shot('25-overview', 100, 300, 515.28, 0, SHOT_W,
                                      [(1, 160, 207), (2, 160, 244), (3, 160, 281)]))

def gallery_overlay():
    # 03 / Homepage gallery: the Work page opens on Front gallery; 1 the tab, 2 Gallery tiles shown.
    return overlay_box(378, 236, shot('26-gallery-top', 320, 351, 515.28, 0, SHOT_W,
                                      [(1, 100, 340), (2, 100, 558)]))

def write_html(name, sections):
    (BUILD / f'{name}.html').write_text(f'<!doctype html><meta charset="utf-8"><style>{CSS}</style>' + ''.join(sections))

# ---------------------------------------------------------------- original pages
def footer_x(n):
    # Right-aligned page numbers: two-digit labels need room for one more digit.
    return b'536.456' if n >= 10 else b'539.456'

def edit_original():
    pdf = GuidePdf(ORIGINAL)
    edits = {}
    for old, new in KEPT.items():
        s = pdf.stream(old - 1)
        s = s.replace(b'10 November 2026', DATE.encode())
        s = re.sub(rb'1 0 0 1 [\d.]+ 27 Tm /F2\+0 8 Tf 9.6 TL \(%d / 11\)' % old,
                   b'1 0 0 1 %s 27 Tm /F2+0 8 Tf 9.6 TL (%d / %d)' % (footer_x(new), new, TOTAL), s)
        assert b'(%d / %d)' % (new, TOTAL) in s, old
        if old == 2:
            s = s.replace(b"( contains each project's copy, cover and page layout.)",
                          b"( contains each project's copy, cover and page layout. Start with section 01.)")
        if old == 3:
            s = s.replace(b'(01 / Opening splash)', b'(02 / Opening splash)')
            for i in (1, 2, 3): s = s.replace(b'(1.%d ' % i, b'(2.%d ' % i)
        if old == 4:
            s = s.replace(b'(02 / Homepage gallery)', b'(03 / Homepage gallery)')
            for i in (1, 2, 3, 4): s = s.replace(b'(2.%d ' % i, b'(3.%d ' % i)
            s = s.replace(b'Use section 03 to add', b'Use section 01 to add')
            a = (b"( or drag its dotted handle. The top) Tj T* (eligible entries appear up to your chosen count; the rest stay hidden. "
                 b"If fewer are available, only those appear.) Tj T* (Films are distributed across the rows.) Tj")
            assert a in s
            s = s.replace(a, b"( or drag its card by the handle. The) Tj T* (first entries appear up to your chosen count; later ones are dimmed and marked Not shown. Films) Tj T* "
                             b"(are spread across the rows.) Tj")
        if old == 9:
            a = b'(. Scroll below Introduction to edit your email,) Tj T* (address and social links.) Tj'
            assert a in s
            s = s.replace(a, b'(. Scroll below Introduction to edit the public email.) Tj T* () Tj')
        edits[old - 1] = s
    pdf.write(BUILD / 'kept.pdf', edits)
    # Header-only copy of the original Project pages page: wordmark and header.
    s = pdf.stream(4)
    cut = s.index(b'(03 / Project pages) Tj T* ET')
    s = s[:cut].rsplit(b'BT ', 1)[0]
    s += b'\nQ\n' * (s.count(b'\nq') - s.count(b'\nQ'))
    pdf.write(BUILD / 'header.pdf', {4: s})

# ---------------------------------------------------------------- render + compose
def render():
    script = BUILD / 'render.cjs'
    script.write_text("""
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const name of process.argv.slice(2)) {
    await page.goto(`file://${__dirname}/${name}.html`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => [...document.images].every(i => i.complete));
    await page.pdf({ path: `${__dirname}/${name}.pdf`, width: '8.26778in', height: '11.69292in', printBackground: true, preferCSSPageSize: true });
  }
  await browser.close();
})();
""")
    import os
    env = {**os.environ, 'PLAYWRIGHT_CORE': str(HERE.parent.parent / 'new-work-site/node_modules/playwright-core')}
    subprocess.run(['node', str(script), 'new', 'overlays'], check=True, env=env)

def compose():
    header, kept, new, overlays = (str(BUILD / f) for f in ('header.pdf', 'kept.pdf', 'new.pdf', 'overlays.pdf'))
    pages = [{'base': header, 'page': 5, 'overlay': new, 'overlayPage': 1}]           # 1 contents
    pages.append({'base': kept, 'page': 2, 'overlay': overlays, 'overlayPage': 2})    # 2 overview
    for i in range(8):                                                                 # 3-10 projects
        pages.append({'base': header, 'page': 5, 'overlay': new, 'overlayPage': i + 2})
    for old in (3, 4, 6, 7, 8):                                                        # 11-15
        pages.append({'base': kept, 'page': old, **({'overlay': overlays, 'overlayPage': 3} if old == 4 else {})})
    pages.append({'base': kept, 'page': 9, 'overlay': overlays, 'overlayPage': 1})     # 16 contact
    pages += [{'base': kept, 'page': 10}, {'base': kept, 'page': 11}]                 # 17-18
    outline = [('Contents', 1), ('00 / Overview', 2), ('01 / Projects', 3), ('1.1 Start a Project', 4),
               ('1.2 Project details', 5), ('1.3 Add the Project’s Assets', 6), ('1.4 Work-page card', 7),
               ('1.5 Project page sections', 8), ('1.6 – 1.7 Credits and publishing', 9),
               ('1.8 – 1.10 Show, edit and check', 10), ('02 / Opening splash', 11), ('03 / Homepage gallery', 12),
               ('04 / Homepage reel', 13), ('05 / Behind the scenes', 14), ('05 / Captions and artwork', 15),
               ('06 / Contact, text and logos', 16), ('06 / Enquiries and navigation', 17), ('07 / Publish and check', 18)]
    links = json.loads((BUILD / 'links.json').read_text())
    plan = {'pages': pages, 'outline': [{'label': l, 'page': n - 1} for l, n in outline], 'links': links}
    (BUILD / 'plan.json').write_text(json.dumps(plan))
    subprocess.run(['swift', str(HERE / 'pdftool.swift'), 'compose', str(BUILD / 'plan.json'), str(OUTPUT)], check=True)

LINK_PROBE = """
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  await page.goto(`file://${__dirname}/new.html`);
  await page.evaluate(() => document.fonts.ready);
  // Measure contents-page link targets in points (1pt = 96/72 px).
  const links = await page.evaluate(() => {
    const k = 72 / 96; const first = document.querySelector('.page').getBoundingClientRect();
    const box = (el) => { const r = el.getBoundingClientRect(); return [(r.left - first.left) * k, (r.top - first.top) * k, r.width * k, r.height * k]; };
    const out = [];
    document.querySelectorAll('.toc-hero ol li').forEach((li) => out.push({ rect: box(li), target: +li.lastElementChild.textContent }));
    out.push({ rect: box(document.querySelector('.toc-hero h2')), target: 3 });
    document.querySelectorAll('.toc-grid a').forEach((a) => out.push({ rect: box(a), target: +a.querySelector('b span:last-child').textContent }));
    return out;
  });
  require('fs').writeFileSync(`${__dirname}/links.json`, JSON.stringify(links.map((l) => ({ page: 0, rect: l.rect, target: l.target - 1 }))));
  await browser.close();
})();
"""

if __name__ == '__main__':
    write_html('new', [contents(), *chapter()])
    write_html('overlays', [contact_overlay(), overview_overlay(), gallery_overlay()])
    edit_original()
    render()
    import os
    (BUILD / 'links.cjs').write_text(LINK_PROBE)
    subprocess.run(['node', str(BUILD / 'links.cjs')], check=True,
                   env={**os.environ, 'PLAYWRIGHT_CORE': str(HERE.parent.parent / 'new-work-site/node_modules/playwright-core')})
    compose()
    # Studio Overview shows the contents page as the guide's cover (640x906 WebP).
    subprocess.run(['swift', str(HERE / 'pdftool.swift'), 'png', str(OUTPUT), '1', str(BUILD / 'p1.png')], check=True)
    subprocess.run(['node', str(HERE / 'cover.cjs'), str(HERE.parent / 'static' / 'editing-guide-cover.webp')], check=True,
                   env={**os.environ, 'PLAYWRIGHT_CORE': str(HERE.parent.parent / 'new-work-site/node_modules/playwright-core')})
    print('wrote', OUTPUT)
