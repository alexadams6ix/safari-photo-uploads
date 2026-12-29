// What the WebKit of this Mac hands to a page, for every accept list and every picture in a folder.
//   swiftc -O test/measure.swift -o measure && ./measure pictures > data.csv
// It opens a page in a window outside the screen and answers the file window itself. No picture leaves the Mac.
import AppKit
import CryptoKit
import WebKit

let lists = [
	"", "image/*", "image/*,image/heic", "image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic", "image/webp",
	"image/jpeg", "image/jpeg,image/png", ".jpg,.png", "image/jpeg,image/png,image/webp", "image/jpeg,image/png,image/heic",
	"image/png", "image/png,image/jpeg", "image/gif", "image/gif,image/jpeg,image/png", "image/heic", "image/heic,image/jpeg", "image/avif",
]
let page = """
<!doctype html><meta charset="utf-8"><input type="file" id="file"><script>
const file = document.getElementById('file')
const pick = (accept) => new Promise((done) => {
	const late = setTimeout(() => { file.onchange = null; done(null) }, 20000)
	file.value = ''
	if (accept) file.accept = accept; else file.removeAttribute('accept')
	file.onchange = async () => {
		clearTimeout(late)
		const got = file.files[0], seal = new Uint8Array(await crypto.subtle.digest('SHA-256', await got.arrayBuffer()))
		done([got.type, got.size, [...seal].map((byte) => byte.toString(16).padStart(2, '0')).join('')])
	}
	file.click()
})
</script>
"""

func stop(_ why: String) -> Never { FileHandle.standardError.write(Data((why + "\n").utf8)); exit(1) }

@MainActor final class Measure: NSObject, WKNavigationDelegate, WKUIDelegate {
	let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 400, height: 300))
	let window = NSWindow(contentRect: NSRect(x: -5000, y: -5000, width: 400, height: 300), styleMask: [.borderless], backing: .buffered, defer: false)
	let pictures: [URL]
	var picked: URL

	init(_ pictures: [URL]) { self.pictures = pictures; picked = pictures[0] }

	func start() {
		NSApplication.shared.setActivationPolicy(.prohibited)
		window.contentView = view
		window.orderBack(nil)
		view.navigationDelegate = self
		view.uiDelegate = self
		view.loadHTMLString(page, baseURL: URL(string: "https://example.com/"))
	}

	func webView(_ view: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor ([URL]?) -> Void) {
		completionHandler([picked])
	}

	func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
		_ = Task {
			print("accept,picked,picked_bytes,received_type,received_bytes,result")
			for accept in lists {
				for picture in pictures {
					picked = picture
					let answer = try? await view.callAsyncJavaScript("return await pick(accept)", arguments: ["accept": accept], in: nil, contentWorld: .page)
					guard let got = answer as? [Any], let type = got[0] as? String, let size = got[1] as? Int, let seal = got[2] as? String,
						let before = try? Data(contentsOf: picture)
					else { stop("No answer for \(picture.lastPathComponent) with accept=\"\(accept)\"") }
					let same = SHA256.hash(data: before).map { String(format: "%02x", $0) }.joined() == seal
					print("\"\(accept)\",\(picture.lastPathComponent),\(before.count),\(type),\(size),\(same ? "as picked" : "converted")")
				}
			}
			exit(0)
		}
	}
}

guard CommandLine.arguments.count > 1,
	let found = try? FileManager.default.contentsOfDirectory(at: URL(fileURLWithPath: CommandLine.arguments[1]), includingPropertiesForKeys: nil)
		.filter({ !$0.hasDirectoryPath && !$0.lastPathComponent.hasPrefix(".") && !$0.lastPathComponent.contains(",") }).sorted(by: { $0.lastPathComponent < $1.lastPathComponent }), !found.isEmpty
else { stop("Usage: measure <folder with pictures>") }
setvbuf(stdout, nil, _IOLBF, 0)
MainActor.assumeIsolated {
	let measure = Measure(found)
	measure.start()
	withExtendedLifetime(measure) { NSApplication.shared.run() }
}
