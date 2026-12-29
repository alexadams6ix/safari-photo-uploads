// What the WebKit of this Mac hands to a page when a picture is dropped on the field, for every accept list and every picture in a folder.
//   swiftc -O test/drop.swift -o drop && ./drop pictures > dropped.csv
// It gives the same table as measure.swift. The drag is made by the program: nothing touches your mouse or your clipboard.
import AppKit
import CryptoKit
import WebKit
let lists = [
	"", "image/*", "image/*,image/heic", "image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic", "image/webp",
	"image/jpeg", "image/jpeg,image/png", ".jpg,.png", "image/jpeg,image/png,image/webp", "image/jpeg,image/png,image/heic",
	"image/png", "image/png,image/jpeg", "image/gif", "image/gif,image/jpeg,image/png", "image/heic", "image/heic,image/jpeg", "image/avif",
]
let page = """
<!doctype html><meta charset="utf-8"><body style="margin:0"><input type="file" id="file" style="display:block;width:400px;height:300px"><script>
const file = document.getElementById('file')
const got = () => new Promise((done) => { setTimeout(() => done(null), 6000); file.onchange = async () => { const f = file.files[0]
 const seal = new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer())); done([f.type, f.size, [...seal].map((b) => b.toString(16).padStart(2, '0')).join('')]) } })
</script>
"""
@MainActor final class Drag: NSObject, @preconcurrency NSDraggingInfo {
	let board: NSPasteboard, window: NSWindow
	init(_ url: URL, _ window: NSWindow) { board = NSPasteboard(name: NSPasteboard.Name("drop-test-\(UUID().uuidString)")); self.window = window; super.init()
		let names = NSPasteboard.PasteboardType("NSFilenamesPboardType"); board.declareTypes([names, .fileURL], owner: nil)
		board.setPropertyList([url.path], forType: names); board.setString(url.absoluteString, forType: .fileURL) }
	var draggingDestinationWindow: NSWindow? { window }
	var draggingSourceOperationMask: NSDragOperation { [.copy, .generic] }
	var draggingLocation: NSPoint { NSPoint(x: 100, y: 150) }
	var draggedImageLocation: NSPoint { draggingLocation }
	var draggedImage: NSImage? { nil }
	var draggingPasteboard: NSPasteboard { board }
	var draggingSource: Any? { nil }
	var draggingSequenceNumber: Int { 1 }
	var draggingFormation: NSDraggingFormation = .default
	var animatesToDestination = false
	var numberOfValidItemsForDrop = 1
	var springLoadingHighlight: NSSpringLoadingHighlight { .none }
	func slideDraggedImage(to screenPoint: NSPoint) {}
	func resetSpringLoading() {}
	func enumerateDraggingItems(options: NSDraggingItemEnumerationOptions, for view: NSView?, classes: [AnyClass], searchOptions: [NSPasteboard.ReadingOptionKey: Any], using block: @escaping (NSDraggingItem, Int, UnsafeMutablePointer<ObjCBool>) -> Void) {}
}
@MainActor final class Measure: NSObject, WKNavigationDelegate {
	let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 400, height: 300))
	let window = NSWindow(contentRect: NSRect(x: -5000, y: -5000, width: 400, height: 300), styleMask: [.borderless], backing: .buffered, defer: false)
	let pictures: [URL]
	init(_ p: [URL]) { pictures = p }
	func start() { NSApplication.shared.setActivationPolicy(.prohibited); window.contentView = view; window.orderBack(nil); view.navigationDelegate = self
		view.loadHTMLString(page, baseURL: URL(string: "https://example.com/")) }
	func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
		_ = Task {
			for accept in lists { for picture in pictures {
				_ = try? await view.callAsyncJavaScript("file.value=''; if (accept) file.accept = accept; else file.removeAttribute('accept'); window.answer = got()", arguments: ["accept": accept], in: nil, contentWorld: .page)
				let drag = Drag(picture, window)
				_ = view.draggingEntered(drag); try? await Task.sleep(for: .milliseconds(120))
				let op = view.draggingUpdated(drag); try? await Task.sleep(for: .milliseconds(120)); _ = view.draggingUpdated(drag)
				let took = view.prepareForDragOperation(drag) && view.performDragOperation(drag)
				let answer = try? await view.callAsyncJavaScript("return await window.answer", arguments: [:], in: nil, contentWorld: .page)
				let before = (try? Data(contentsOf: picture)) ?? Data()
				if let got = answer as? [Any], let type = got[0] as? String, let size = got[1] as? Int, let seal = got[2] as? String {
					let same = SHA256.hash(data: before).map { String(format: "%02x", $0) }.joined() == seal
					print("\"\(accept)\",\(picture.lastPathComponent),\(before.count),\(type),\(size),\(same ? "as picked" : "converted")")
				} else { print("\"\(accept)\",\(picture.lastPathComponent),nothing,op \(op.rawValue),took \(took)") }
			} }
			exit(0)
		}
	}
}
setvbuf(stdout, nil, _IOLBF, 0)
print("accept,picked,picked_bytes,received_type,received_bytes,result")
MainActor.assumeIsolated {
	let found = try! FileManager.default.contentsOfDirectory(at: URL(fileURLWithPath: CommandLine.arguments[1]), includingPropertiesForKeys: nil).filter { !$0.lastPathComponent.hasPrefix(".") }.sorted { $0.lastPathComponent < $1.lastPathComponent }
	let m = Measure(found); m.start(); withExtendedLifetime(m) { NSApplication.shared.run() }
}
