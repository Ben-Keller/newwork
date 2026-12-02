// Guide PDF helper (macOS PDFKit). Usage:
//   swift pdftool.swift text <pdf>
//   swift pdftool.swift png <pdf> <page> <out.png>
//   swift pdftool.swift compose <plan.json> <out.pdf>
// compose plan: {"pages":[{"base":"a.pdf","page":3,"overlay":"b.pdf","overlayPage":1}...],
//                "outline":[{"label":"…","page":0}], "links":[{"page":0,"rect":[x,y,w,h],"target":5}]}
// Base pages are copied as-is (keeping text); overlay pages are drawn on top via CoreGraphics.
import PDFKit
import AppKit
let args = CommandLine.arguments
func doc(_ path: String) -> PDFDocument { PDFDocument(url: URL(fileURLWithPath: path))! }
switch args[1] {
case "text":
  let d = doc(args[2])
  for i in 0..<d.pageCount { print("=== page \(i+1)"); print(d.page(at: i)!.string ?? "") }
case "png":
  let page = doc(args[2]).page(at: Int(args[3])! - 1)!
  let img = page.thumbnail(of: NSSize(width: 1190, height: 1684), for: .mediaBox)
  let rep = NSBitmapImageRep(data: img.tiffRepresentation!)!
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: args[4]))
case "compose":
  struct Page: Decodable { let base: String; let page: Int; let overlay: String?; let overlayPage: Int? }
  struct Outline: Decodable { let label: String; let page: Int }
  struct Link: Decodable { let page: Int; let rect: [Double]; let target: Int }
  struct Plan: Decodable { let pages: [Page]; let outline: [Outline]; let links: [Link] }
  let plan = try! JSONDecoder().decode(Plan.self, from: Data(contentsOf: URL(fileURLWithPath: args[2])))
  let out = PDFDocument()
  var cache: [String: PDFDocument] = [:]
  func load(_ p: String) -> PDFDocument { if let d = cache[p] { return d }; let d = doc(p); cache[p] = d; return d }
  for (index, entry) in plan.pages.enumerated() {
    var page = load(entry.base).page(at: entry.page - 1)!.copy() as! PDFPage
    if let overlay = entry.overlay {
      // Flatten base + overlay into one page with CoreGraphics (vector), then reload.
      let tmp = URL(fileURLWithPath: NSTemporaryDirectory()).appendingPathComponent("guide-\(index).pdf")
      let basePage = CGPDFDocument(URL(fileURLWithPath: entry.base) as CFURL)!.page(at: entry.page)!
      let top = CGPDFDocument(URL(fileURLWithPath: overlay) as CFURL)!.page(at: entry.overlayPage ?? 1)!
      var box = basePage.getBoxRect(.mediaBox)
      let ctx = CGContext(tmp as CFURL, mediaBox: &box, nil)!
      ctx.beginPDFPage(nil); ctx.drawPDFPage(basePage); ctx.drawPDFPage(top); ctx.endPDFPage(); ctx.closePDF()
      page = PDFDocument(url: tmp)!.page(at: 0)!
    }
    out.insert(page, at: out.pageCount)
  }
  let height = out.page(at: 0)!.bounds(for: .mediaBox).height
  for link in plan.links {
    let page = out.page(at: link.page)!
    let r = link.rect
    let annotation = PDFAnnotation(bounds: CGRect(x: r[0], y: height - r[1] - r[3], width: r[2], height: r[3]), forType: .link, withProperties: nil)
    annotation.destination = PDFDestination(page: out.page(at: link.target)!, at: CGPoint(x: 0, y: height))
    annotation.border = PDFBorder(); annotation.border?.lineWidth = 0
    page.addAnnotation(annotation)
  }
  let root = PDFOutline()
  for (i, item) in plan.outline.enumerated() {
    let node = PDFOutline(); node.label = item.label
    node.destination = PDFDestination(page: out.page(at: item.page)!, at: CGPoint(x: 0, y: height))
    root.insertChild(node, at: i)
  }
  out.outlineRoot = root
  out.documentAttributes = [PDFDocumentAttribute.titleAttribute: "New Work | A visual guide to editing", PDFDocumentAttribute.authorAttribute: "New Work"]
  out.write(to: URL(fileURLWithPath: args[3]))
  print("pages", out.pageCount)
default: print("unknown mode")
}
