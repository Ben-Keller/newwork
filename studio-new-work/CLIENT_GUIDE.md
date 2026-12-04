# Editing the New Work website

Open [New Work Studio](https://new-work.sanity.studio/) and choose **Website content**. The Overview screen has direct links to the main editing areas.

| Change | Where to edit |
|---|---|
| Opening splash footage | Work page → Opening splash → Splash video and Splash still image |
| Homepage reel | Work page → Homepage reel preview → Vimeo reel URL (or Poster and Desktop source); enable the preview |
| Public email | Contact page → Contact details → Contact email |
| Enable website enquiries | Contact page → Enquiry form → Formspree form endpoint |
| Social profiles (search only, not shown) | Contact page → Contact details → Social links |
| Homepage tiles | Work page → Front gallery; select and order placements; set Gallery tiles shown (default 16, range 1–40) |
| Keep unused placements | Work page → Front gallery → Reserve gallery assets; these do not appear on the site |
| Homepage train-board messages | Work page → Homepage ticker → Ticker messages |
| City/time entries | Work page → Homepage ticker → City clocks; select SF, LA and/or NYC, or clear all for messages only |
| BTS title, subtitle and pictures | Work page → Behind the scenes; selected Assets retain their order |
| “Looking to create something impactful?” | Footer → Callout & ticker → Contact callout |
| Footer train-board words | Footer → Callout & ticker → Footer ticker messages |
| Client logos | Footer → Client logos; drag to reorder, replace each name and artwork, optionally add a link |
| Copyright | Footer → Legal line |
| Gallery hover label | Projects → Project details → Client / commissioner; only this client label appears in the train board |
| Horizontal, stacked and compact logos | Brand & navigation → Brand; each placement has its own field |
| Header “film + photo…” wording | Brand & navigation → Brand → Header description |

Contact placeholders are intentionally retained. Replace them whenever the real details are ready; no code change is needed. The Contact page shows the form and email only; Location and social links are kept but not displayed. The email should be a valid public inbox. Placeholder email warnings are reminders and do not prevent publishing.

The Contact form asks for a project brief, name and email. It sends directly through Formspree when a valid **Contact page → Enquiry form → Formspree form endpoint** is published. Without an endpoint, it stays in **Copy enquiry** mode and clearly says nothing has been sent. The public Contact email is a separate setting and remains available as an alternative.

To connect it, create an agency-owned [Formspree account](https://formspree.io/register), verify the email, and create **New Work Agency → Website enquiries**. Choose and verify the receiving inbox. Copy the public `https://formspree.io/f/…` endpoint from the form's **Integration** tab into Sanity and Publish. Never paste a password or private API key into Sanity.

The receiving inbox, notifications, spam settings and submission archive are managed in Formspree. Changing the public email in Sanity does not change the form's recipient. The website includes a hidden honeypot. If Formspree requires a CAPTCHA, the visitor can explicitly continue on Formspree to complete it. Test the account's selected spam settings before launch; do not disable them simply to make a test pass. Domain restrictions, when enabled, must allow `ben-keller.github.io` for review and the approved custom-domain hostnames at launch.

**Contact page → Enquiry form → Enquiry confirmation message** controls the text shown after a successful send. Leave it empty for the standard thank-you message. It does not change error messages or copy-only mode.

After the website rebuild finishes, submit one clearly marked test enquiry. Check both Formspree's submission archive and the receiving inbox, including spam, and check that replying addresses the visitor's email. A website success message confirms service acceptance; inbox delivery must be verified separately. Failed requests retain the typed details and offer a copy/email fallback. The website does not put enquiry text in the URL, browser storage or Sanity.

Ticker styling is fixed to the selected Tall train board. Longer phrases cycle across a single line. City times update automatically using the correct local timezone, including daylight saving time. No manual daily time editing is needed.

Gallery placement changes do not delete underlying projects or assets. Set **Gallery tiles shown** under **Work page → Front gallery** to choose the count (1–40, default 16). The top eligible entries appear; extra entries remain hidden. If fewer entries are available, only those appear. Multiples of four fill desktop rows. Publish the Work page after changing the count.

For BTS, use the Asset library to upload a photograph, add its image description and connect it to the relevant approved Project. Publish that Asset and choose it under Work page → Behind the scenes. Set **BTS photos shown** (1–24, default 12) to control how many top photographs appear. Turn off **Show Behind the scenes** to hide the section. Turn off **Use portfolio photos when empty** to prevent fallback pictures appearing before real BTS photographs are selected. Photographs are display-only; clicking them does not open a project. Open a selected photograph and enter **Photo caption** to replace its project-title label. **Show photo captions** and **Show photo numbers** control labels across the board.

Under **Pinboard artwork**, keep **Original storyboard**, choose **No artwork**, or select **Custom artwork** to replace it with your own pieces. Add each image under **Custom artwork pieces**, give it a Studio name, and set **Place after photo** (0 means before the first; numbers beyond the photo count place it at the end). Choose Standard or Large and Left, Straight or Right tilt. Drag pieces to order artwork sharing the same position, or turn on **Hide artwork** to keep a piece for later. Transparent PNG/WebP works well; the full image is shown. Artwork is decorative and non-clickable, requires no Project assignment, and does not count toward the photo limit. An empty custom list shows no artwork. The felt background stays unchanged. The default heading outlines “Behind”. Real BTS photos have not been supplied yet.

Use transparent SVG logo artwork where available; supply its width and height (viewBox dimensions) to preserve its proportions. PNG images are also supported, but use transparency because the site renders these logos in black. Clearing an optional logo field falls back to the approved local artwork. The opening and homepage share one wordmark implementation. The approved horizontal artwork keeps its individual-letter media treatment; custom replacement artwork displays as a single image.

## Splash and reel

The opening splash and the homepage reel are separate videos. For the splash, open **Work page → Opening splash**, upload a short compressed MP4 or WebM (5–15 seconds, up to 20 MB), and add a matching **Splash still image**. Publish the Work page. The clip loops silently inside the opening lettering; the still appears while loading and for reduced-motion visitors. Clear both fields and publish to restore the automatic footage selection.

For the player below the gallery, open **Work page → Homepage reel preview**. For a streamed reel, paste its public share link into **Vimeo reel URL** (for example, `https://vimeo.com/1043174924`, not a `/manage/` address). Vimeo supplies the poster and playback controls. The video loops muted when in view, pauses offscreen, and stays manual for reduced-motion or data-saving visitors. To use a short uploaded preview instead, clear the Vimeo URL, upload a **Poster** and **Desktop source**, and optionally add **Mobile source**. Turn on **Show the reel preview on the Work page**, then Publish. Turning it off restores the existing project-preview fallback. To hide the entire player, turn off **Show reel section**. Full-length films belong on a dedicated streaming service.

## Save and publish

Edits save as drafts. Press **Publish** when the change is ready. If you created a new Project/Asset, publish it as well as the page that selects it. Existing legacy fields are retained privately for recovery and are not part of the revised editor.

The website at [the client review address](https://ben-keller.github.io/newwork/) is built from published content. Published changes are checked every 15 minutes; a changed document triggers a validated rebuild and deployment. Allow the build to finish, then refresh the site. GitHub can occasionally delay scheduled checks. The Overview screen shows the latest website build time and whether newer published edits are waiting.

You do not need a deployment token. Draft edits never trigger publication. If the site has not updated after an hour, contact Ben so he can inspect the publishing run. The current review address stays out of search indexes. newworkagency.com remains separate until the agreed domain launch.

Oliver and Michael already have Studio invitations. Accept the existing invitation and use that same email to sign in.
For developer-assisted local review, the single website runs on port 4327. Its default mode uses prototype content. Stop it and run `npm run dev:cms` in `new-work-site/` to read published CMS content at that same address. The packaged release can be tested separately on port 4330.

Final project titles, copy and metadata still deserve editorial review. Rights approval remains the client's responsibility and is not an added CMS publication gate.

## Projects and assets

The visual guide's **01 Projects** section walks through this step by step with screenshots.

1. Click **+** and choose **Feature project** (the default: each photo or film opens as a pop-up from the gallery, with no page to build), **Video project** or **Photo project**. Add the title, then **Generate** the slug (the page address; it is hidden once set).
2. Fill in **Project details**: client, year, at least one output type, page template, role and a short description.
3. In **Asset library → By project → your Project**, click **+** and choose **Image for this project** or **Film or short loop for this project** (the Project link is filled in). Add the media and an accessibility description, then **Publish** the Asset. Order **0** becomes the opening image or film of the Project page.
4. **Work-page card**: a cover still with a description; an optional silent preview clip.
5. **Project page**: add sections (images, films, text) in the order they should appear. Pages show the opening image plus up to six more.
6. **Credits**, then **Approval & publishing → Approved for website**, then **Publish**.

A Project appears only when it is approved and published, has a cover with a description, at least one linked Asset that is published and complete, and at least one image or video section. One unfinished Asset hides the whole Project. The warning triangle at the top right of a Project lists anything missing under “Before this can appear on the website”.

Every image, video or file has one Asset record with its description, caption and credit. Brand files may remain unlinked. Use Vimeo or YouTube for full films (unlisted Vimeo links work); small Sanity video uploads are for preview clips.

## Project templates

Every Project page uses one of two templates. Choose it under **Project details → Page template**; each option shows a small preview.

- **Video**: opens on the film (the Work-page card video), then a few stills, the short description and credits.
- **Photo**: opens on a lead photograph, then the photographs form the page. The photo someone clicked in the gallery becomes the lead.

There is no size or layout switch: image sizes follow each picture's shape. Pages show the opening image or film plus up to six more, then the credits and the next project. Extra media stays saved in the Project but is not shown. Keep the short description brief; credits appear exactly as entered.

The old **Featured** template is retired. Projects that still use it show a notice. Until you choose, the website shows them as Video when the project has a film and as Photo when it does not.

## Hidden pages for sharing

To share a project without showing it on the homepage, turn on **Project details → Hidden page**, choose **Approved for website** and Publish. The page goes live at the website address plus `/work/` and the URL slug (for example `/work/silver-peak-auto-body`) after the next update. It is left off the homepage gallery, next/previous project links and search engines, and its own page points on to the first listed project. Turn it off to list the project normally. Full films can use unlisted Vimeo links (`vimeo.com/123456789/abcdef1234`); the privacy part is kept so the film plays.

## V3 placeholders — 20 October 2026

The six numbered footer marks are temporary client-logo placeholders. Replace them individually under **Footer → Client logos** with an approved monochrome SVG or transparent PNG and the correct client name. Artwork is displayed in the current page color. Choose **Project** to link a logo to its project page and preview that project's cover image on hover or keyboard focus. On touchscreens, tapping opens the project directly. The project must be published and visible. Existing entries without a selection automatically use the project with the same client name when there is exactly one match; select a Project explicitly if a client has multiple projects. An optional HTTPS external link is used only without a Project selection and has no image preview. Clear the collection to hide it entirely.

Photography uses neutral public titles and numbered Client labels until the final names are supplied. Edit the client label in **Projects → Project details** and individual photograph titles in **Assets**. Internal ownership and existing URLs are preserved. Personal photographer/director names were removed from public titles and credits for this revision.

## Homepage search and sharing

Use **Work page → Search & sharing** to edit the homepage search title, description and sharing image. Publish the Work page. The review website remains excluded from search engines until launch.
