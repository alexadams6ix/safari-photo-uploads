"""build.py: writes index.html from page.html and data.csv. The table in the page is the data file, nothing is typed twice."""
import csv, html, pathlib
HERE = pathlib.Path(__file__).parent
SHARE = 'https://cdn.imagera.ai/samples/labs/safari-photo-uploads/1975da8e0c30.jpg'
rows = list(csv.DictReader(open(HERE / 'data.csv', newline='')))
KINDS = [('photo.heic', 'heic', 'HEIC'), ('photo.jpg', 'jpeg', 'JPEG'), ('shot.png', 'png', 'PNG'), ('pic.webp', 'webp', 'WebP'), ('moving.gif', 'gif', 'GIF, animated'), ('pic.avif', 'avif', 'AVIF')]
GROUPS = [
    ('Every picture arrives as it was picked', ['', 'image/*', 'image/*,image/heic', 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic', 'image/webp']),
    ('What isn’t on the list becomes a JPEG', ['image/jpeg', 'image/jpeg,image/png', '.jpg,.png', 'image/jpeg,image/png,image/webp', 'image/jpeg,image/png,image/heic']),
    ('What isn’t on the list becomes a PNG', ['image/png', 'image/png,image/jpeg']),
    ('What isn’t on the list becomes a GIF', ['image/gif', 'image/gif,image/jpeg,image/png']),
    ('What isn’t on the list becomes a HEIC', ['image/heic', 'image/heic,image/jpeg']),
    ('What isn’t on the list becomes an AVIF', ['image/avif']),
]
NAME = {'image/jpeg': ('jpeg', 'JPEG'), 'image/png': ('png', 'PNG'), 'image/heic': ('heic', 'HEIC'), 'image/avif': ('avif', 'AVIF'), 'image/gif': ('gif', 'GIF')}
size = lambda n: f'{n / 1e6:.1f} MB' if n >= 1e6 else f'{n / 1e3:.0f} KB'
cell = {(r['accept'], r['picked']): r for r in rows}
assert sorted({r['accept'] for r in rows}) == sorted(a for _, L in GROUPS for a in L)
head = ''.join(f'<th scope="col" data-k="{k}">{n} <span>{size(int(cell[("", f)]["picked_bytes"]))}</span></th>' for f, k, n in KINDS)
body = ''
for title, lists in GROUPS:
    body += f'<tbody>\n<tr class="group"><th scope="rowgroup" colspan="7">{title}</th></tr>\n'
    for a in lists:
        line = f'<th scope="row">{"<code>" + html.escape(a.replace(",", ", ")) + "</code>" if a else "no <code>accept</code>"}</th>'
        for f, k, n in KINDS:
            r = cell[(a, f)]
            if r['result'] == 'converted':
                c, t = NAME[r['received_type']]; line += f'<td data-k="{k}"><span class="to {c}"><b>{t}</b> {size(int(r["received_bytes"]))}</span></td>'
            else: line += f'<td data-k="{k}"><span>as picked</span></td>'
        body += f'<tr>{line}</tr>\n'
    body += '</tbody>\n'
options = ''.join(f'<option value="{html.escape(a)}"{" selected" if a == "image/jpeg,image/png" else ""}>{html.escape(a.replace(",", ", ")) or "no accept"}</option>' for _, L in GROUPS for a in L)
kinds = ''.join(f'<button type="button" data-k="{k}" aria-pressed="{"true" if k == "heic" else "false"}">{n.split(",")[0]}</button>' for f, k, n in KINDS)
page = (HERE / 'page.html').read_text(encoding='utf8')
for name, value in {'HEAD': head, 'BODY': body, 'OPTIONS': options, 'KINDS': kinds, 'LISTS': str(sum(len(L) for _, L in GROUPS)), 'CELLS': str(len(rows)), 'SHARE': SHARE, 'CHANGED': str(sum(r['result'] == 'converted' for r in rows))}.items():
    assert '{{' + name + '}}' in page, name
    page = page.replace('{{' + name + '}}', value)
assert '{{' not in page
(HERE / 'index.html').write_text(page, encoding='utf8'); print(len(page), 'characters')
