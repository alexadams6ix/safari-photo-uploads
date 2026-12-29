# What Safari does to a photo before your site gets it

A visitor picks a 4.2 MB `photo.heic` in `<input type="file" accept="image/gif,image/jpeg,image/png">`. On a Mac with Safari your server
receives a 10 MB GIF with 256 colours. Name JPEG first and it receives a JPEG.

This repository holds the measurements, the program that made them, and the page that shows them:
**https://imagera.ai/labs/safari-photo-uploads**

| File | What it is |
|---|---|
| [`data.csv`](data.csv) | 17 accept lists × 6 kinds of pictures in the WebKit of macOS 27.2, the engine of Safari 27.2, 28 December 2026 |
| [`more.csv`](more.csv) | 12 more lists: TIFF, BMP, SVG, `*/*`, WebP before JPEG, and an animated WebP |
| [`iphone.csv`](iphone.csv) | one HEIC in Apple's iPhone simulator, iOS 27.2, with the three positions of the picker's Format switch |
| [`test/measure.swift`](test/measure.swift) | the program behind `data.csv` |
| [`src/look.js`](src/look.js) | tells JPEG, PNG, GIF, WebP, HEIC and AVIF apart by their first bytes, and reads camera, date and place |

## The rule

Safari takes the first type in the list that it can write (JPEG, PNG, GIF, HEIC, AVIF, TIFF and BMP, but not WebP or SVG) and converts
every picture whose own type is not in the list into that. `image/*`, `*/*` or no list switches converting off. For a few sites
WebKit has an exception by name and turns HEIC into JPEG all the same (`shouldTranscodeHeicImagesForURL`).

## Measure your own Mac

Put one picture of each kind into a folder, then:

```sh
swiftc -O test/measure.swift -o measure
./measure pictures > data.csv
```

It takes about ten seconds. `test/drop.swift` works the same way and drops the pictures on the field, which takes about a minute. Each opens a window outside the screen, compares the bytes, and sends nothing anywhere. If your macOS gives another table than
ours, please open an issue with the file and the version.

## Change the page

`page.html` holds the words, `data.csv` the numbers. `python3 build.py` joins them into `index.html`. There are no packages to install.

```sh
python3 build.py
node --test
```

## What we didn't test

A real iPhone, and Firefox. The program answers Safari's file window itself. For what people can pick there we read `_allowedFileExtensions`, the endings
that WebKit gives to the window: everything on the list, plus HEIC as soon as the list names a type Safari can write.
The numbers for the iPhone come from Apple's simulator and from one HEIC. The transparent logo, the EXIF data and Chrome were single tries
by hand.

MIT licence. Made by the team of [Imagera](https://imagera.ai). The code was written with AI assistance (Claude Code).
