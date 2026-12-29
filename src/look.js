// What a picture file really is, by its first bytes, and what the camera wrote into it. Nothing here leaves the page.

const letters = (bytes, from, to) => String.fromCharCode(...bytes.subarray(from, to));

/** 'JPEG', 'PNG', 'GIF', 'WebP', 'HEIC', 'AVIF', or '' for anything else. The first 512 bytes are enough. */
export function kindOf(bytes) {
	if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'JPEG';
	if (letters(bytes, 0, 8) === '\x89PNG\r\n\x1a\n') return 'PNG';
	if (/^GIF8[79]a/.test(letters(bytes, 0, 6))) return 'GIF';
	if (letters(bytes, 0, 4) === 'RIFF' && letters(bytes, 8, 12) === 'WEBP') return 'WebP';
	if (letters(bytes, 4, 8) === 'ftyp') {
		// a list of names, four letters each, as long as the first four bytes say; the third name is a version number
		const names = letters(bytes, 8, Math.min(bytes[2] * 256 + bytes[3], 512)).match(/.{4}/gs) ?? [];
		names.splice(1, 1);
		if (names.includes('avif') || names.includes('avis')) return 'AVIF';
		if (['heic', 'heix', 'heim', 'heis'].some((name) => names.includes(name))) return 'HEIC';
	}
	return '';
}

/** Camera, date and place from the EXIF block, wherever in the file it lies. */
export function notesOf(bytes) {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	for (let at = 0; at < bytes.length - 16; at++) {
		const little = bytes[at] === 0x49 && bytes[at + 1] === 0x49 && bytes[at + 2] === 42 && bytes[at + 3] === 0;
		const big = bytes[at] === 0x4d && bytes[at + 1] === 0x4d && bytes[at + 2] === 0 && bytes[at + 3] === 42;
		if (!little && !big) continue;
		const found = readBlock(view, at, little);
		if (found.camera || found.date || found.place) return found;
	}
	return { camera: '', date: '', place: false };
}

function readBlock(view, start, little) {
	const list = (at) => {
		const tags = new Map();
		if (at < 8 || start + at + 2 > view.byteLength) return tags;
		const count = view.getUint16(start + at, little);
		if (count === 0 || count > 200 || start + at + 2 + count * 12 > view.byteLength) return tags;
		for (let i = 0; i < count; i++) {
			const row = start + at + 2 + i * 12, type = view.getUint16(row + 2, little);
			if (type === 0 || type > 13 && type !== 129) return new Map();
			tags.set(view.getUint16(row, little), { count: view.getUint32(row + 4, little), value: view.getUint32(row + 8, little), row });
		}
		return tags;
	};
	const words = (tag) => {
		if (!tag || tag.count > 200) return '';
		const from = tag.count > 4 ? start + tag.value : tag.row + 8;
		if (from + tag.count > view.byteLength) return '';
		return letters(new Uint8Array(view.buffer, view.byteOffset + from, tag.count), 0, tag.count).split('\0')[0].replace(/[^ -~]+/g, '').trim();
	};
	const first = list(view.getUint32(start + 4, little));
	const shot = first.has(0x8769) ? list(first.get(0x8769).value) : new Map();
	const gps = first.has(0x8825) ? list(first.get(0x8825).value) : new Map();
	return { camera: words(first.get(0x0110)), date: words(shot.get(0x9003)) || words(first.get(0x0132)), place: gps.has(2) && gps.has(4) };
}
