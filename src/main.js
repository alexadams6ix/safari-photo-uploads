import { kindOf, notesOf } from './look.js';

const $ = (id) => document.getElementById(id);
const file = $('file'), list = $('list'), got = $('got'), table = $('table');

const size = (bytes) => bytes < 1e3 ? `${bytes} ${bytes === 1 ? 'byte' : 'bytes'}` : bytes < 999500 ? `${Math.round(bytes / 1e3)} KB` : `${(bytes / 1e6).toFixed(1)} MB`;
const row = (name, value) => {
	const dt = document.createElement('dt'), dd = document.createElement('dd');
	dt.textContent = name; dd.textContent = value;
	return [dt, dd];
};

/** Bigger files are only looked at from the front: they are films or raw photos. */
const MOST = 60e6;

let turn = 0;
async function show(chosen, accept) {
	const mine = ++turn;
	got.setAttribute('aria-busy', 'true');
	got.replaceChildren(...row('Reading', chosen.name));
	let kind, inside;
	try {
		const bytes = new Uint8Array(await (chosen.size > MOST ? chosen.slice(0, 1e6) : chosen).arrayBuffer());
		if (mine !== turn) return;
		kind = kindOf(bytes);
		const notes = notesOf(bytes);
		inside = [notes.camera, notes.date && 'the date', notes.place && 'the GPS position'].filter(Boolean).join(', ');
	} catch {
		if (mine === turn) got.replaceChildren(...row('Your file', 'could not be read. Please choose it again.'));
		return;
	}
	let drawn;
	try {
		const picture = await createImageBitmap(chosen);
		drawn = `yes, ${picture.width} × ${picture.height}`;
		picture.close();
	} catch {
		drawn = 'no';
	}
	if (mine !== turn) return;
	got.replaceChildren(
		...row('With accept', accept || 'none'),
		...row('By its first bytes', kind || (chosen.size ? 'not one of the six kinds' : 'empty')),
		...row('file.type', chosen.type || 'none'),
		...row('Size', size(chosen.size)),
		...row('Name', chosen.name),
		...row('EXIF data', inside || 'none found'),
		...row('This browser can draw it', drawn),
	);
	got.setAttribute('aria-busy', 'false');
	got.classList.remove('new');
	void got.offsetWidth;
	got.classList.add('new');
}

$('choose').addEventListener('click', () => {
	if (list.value) file.accept = list.value;
	else file.removeAttribute('accept');
	file.value = '';
	file.click();
});
file.addEventListener('change', () => { if (file.files[0]) show(file.files[0], file.accept); });

// On a phone the table shows one kind of picture at a time.
$('kinds').addEventListener('click', (event) => {
	const key = event.target.closest('button');
	if (!key) return;
	table.dataset.show = key.dataset.k;
	for (const other of $('kinds').children) other.setAttribute('aria-pressed', String(other === key));
});
