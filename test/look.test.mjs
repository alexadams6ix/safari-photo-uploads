import test from 'node:test';
import assert from 'node:assert/strict';
import { kindOf, notesOf } from '../src/look.js';

const bytes = (...parts) => new Uint8Array(parts.flatMap((part) => typeof part === 'string' ? [...part].map((c) => c.charCodeAt(0)) : [...part]));
const box = (...brands) => bytes([0, 0, 0, 12 + 4 * brands.length], 'ftyp', brands[0], [0, 0, 0, 0], ...brands.slice(1));

test('knows the six kinds by their first bytes, whatever the name says', () => {
	assert.equal(kindOf(bytes([0xff, 0xd8, 0xff, 0xe0])), 'JPEG');
	assert.equal(kindOf(bytes('\x89PNG\r\n\x1a\n')), 'PNG');
	assert.equal(kindOf(bytes('GIF89a')), 'GIF');
	assert.equal(kindOf(bytes('RIFF', [1, 2, 3, 4], 'WEBPVP8 ')), 'WebP');
	assert.equal(kindOf(box('heic', 'mif1', 'heic')), 'HEIC');
	assert.equal(kindOf(box('mif1', 'mif1', 'heic')), 'HEIC');
	assert.equal(kindOf(box('avif', 'mif1', 'avif')), 'AVIF');
	assert.equal(kindOf(box('mif1', 'avif', 'mif1')), 'AVIF');
});

test('reads the list of names to its end and no further', () => {
	assert.equal(kindOf(bytes(box('heic', 'mif1', 'heic'), 'metaavif')), 'HEIC');
	assert.equal(kindOf(bytes(box('isom', 'mp42'), 'freeheic')), '');
	assert.equal(kindOf(box('mif1', ...Array(20).fill('miaf'), 'heic')), 'HEIC');
	assert.equal(kindOf(box('mp42', 'xhei', 'cavi', 'fabc')), '');
	assert.equal(kindOf(box('hevc', 'msf1', 'hevc')), '');
});

test('a film, a sound file, a short file and an empty one are none of them', () => {
	assert.equal(kindOf(box('isom', 'mp42')), '');
	assert.equal(kindOf(bytes('RIFF', [1, 2, 3, 4], 'WAVEfmt ')), '');
	assert.equal(kindOf(bytes('RIFF')), '');
	assert.equal(kindOf(new Uint8Array()), '');
});

/** A small EXIF block with a camera, a date and a place, in either byte order. */
function exif(little, place = true) {
	const data = new Uint8Array(200), view = new DataView(data.buffer);
	data.set(little ? [0x49, 0x49, 42, 0] : [0x4d, 0x4d, 0, 42]);
	view.setUint32(4, 8, little);
	const row = (at, tag, type, count, value) => { view.setUint16(at, tag, little); view.setUint16(at + 2, type, little); view.setUint32(at + 4, count, little); view.setUint32(at + 8, value, little); };
	view.setUint16(8, 3, little);
	row(10, 0x0110, 2, 9, 120); row(22, 0x8769, 4, 1, 60); row(34, 0x8825, 4, 1, 80);
	view.setUint16(60, 1, little); row(62, 0x9003, 2, 20, 130);
	view.setUint16(80, 2, little); row(82, place ? 2 : 5, 5, 3, 0); row(94, place ? 4 : 6, 5, 3, 0);
	data.set(bytes('iPhone 9\0'), 120); data.set(bytes('2025:01:14 14:48:12\0'), 130);
	return data;
}

test('reads camera, date and place in both byte orders, anywhere in the file', () => {
	for (const little of [true, false]) {
		const file = new Uint8Array(700); file.set(exif(little), 411);
		file.set([0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0, 1, 4, 0, 1], 100); // another block without notes stands before it
		assert.deepEqual(notesOf(file), { camera: 'iPhone 9', date: '2025:01:14 14:48:12', place: true });
	}
	assert.equal(notesOf(exif(true, false)).place, false);
});

test('a line ends at its first zero, and Exif 3 texts are read too', () => {
	const data = exif(true); data.set(bytes('Pix\0 9 X\0'), 120); data[12] = 129;
	assert.equal(notesOf(data).camera, 'Pix');
});

test('never stops at a broken block', () => {
	const whole = exif(true);
	for (let length = 0; length <= whole.length; length++) assert.equal(typeof notesOf(whole.slice(0, length)).place, 'boolean');
	for (let at = 0; at < whole.length; at++) { const bad = whole.slice(); bad[at] = 255; assert.equal(typeof notesOf(bad).place, 'boolean'); }
	assert.deepEqual(notesOf(new Uint8Array(100000)), { camera: '', date: '', place: false });
});
