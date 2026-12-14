"""Check media including the files actually referenced in the generated HTML."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
import csv,hashlib,json,re
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
ASSETS=ROOT/'frontend/assets'
ROOM=ASSETS/'reading-room'
def rows(name):
    with (ROOT/'docs/audit'/name).open(encoding='utf-8-sig') as f:
        return list(csv.reader(f))[1:]
class CheckPage(HTMLParser):
    def __init__(self,file):
        super().__init__();self.file=file;self.refs=0
    def handle_starttag(self,tag,attrs):
        assert tag not in ['script','form','input','iframe','object','embed','button'],self.file
        for key,val in attrs:
            assert not key.startswith('on'),self.file
            if key not in ['href','src']:continue
            url=urlsplit(val)
            assert not url.netloc and not url.scheme and not url.path.startswith('/'),(self.file,val)
            target=(self.file.parent/unquote(url.path)).resolve()
            assert target.is_relative_to(ASSETS) and target.is_file(),(self.file,target)
            self.refs+=1
def main():
    catalog=json.loads((ROOM/'catalog.json').read_text())
    items=catalog['items']
    by_id={x['id']:x for x in items}
    assert len(by_id)==len(items)==len(set(catalog['order']))==294
    assert set(catalog['order'])==set(by_id)
    register={r[0]:r[-1] for r in rows('material-register.csv')}
    raw={r[3] for r in rows('archive-122.csv')}
    for f,t,n,source,digest in rows('material-register.csv'):
        if source:assert source in raw,(f,t)
        assert hashlib.file_digest((ASSETS/f).open('rb'),'sha256').hexdigest()==digest,f
    refs=0
    for it in items:
        src=ASSETS/it['file']
        assert it['file'] in register and src.stat().st_size==it['size']
        if 'poster' in it:assert (ASSETS/it['poster']).is_file()
        assert it['courses'] or it['supplement']
        assert set(it['courses'])==set(c['id'] for c in catalog['courses'] if it['id'] in c['items'])
        if src.parent==ROOM/'pages':
            parser=CheckPage(src);parser.feed(src.read_text());refs+=parser.refs
    for c in catalog['courses']:
        assert {by_id[i]['kind'] for i in c['items']}=={'image','pdf','html'}
        assert len(c['items'])==len(set(c['items']))
    assert [c['id'] for c in catalog['courses']]==list(range(1,9))
    assert sum(v.get('pages',0) for v in items)==112
    assert 0 not in by_id and not (ROOM/'book.json').exists()
    assert not (ROOM/'thumbs/0.jpg').exists()
    assert not list(ASSETS.rglob('007bccd3702cf485589e.pdf'))
    assert {f.relative_to(ASSETS).as_posix() for f in ASSETS.rglob('*.pdf')}=={v['file'] for v in items if v['kind']=='pdf'}
    assert len(register)==304
    assert {33,64,94,123,141} <= set(by_id)
    for file in [ROOT/'frontend/index.html',ROOT/'docs/原图索引.html',*ASSETS.glob('application/*.js'),*ROOM.glob('*.js'),*ROOM.glob('pages/*.html')]:
        assert not any(t in file.read_text() for t in ['007bccd3702cf485589e','book.json','共享书籍','thumbs/0.jpg']),file
    papers=json.loads((ASSETS/'lesson2-fix43/sources.json').read_text())
    assert len(papers['figures'])==12 and all(v['excerpt'] for v in papers['figures'])
    for item in papers['figures']:
        assert item['src'][8:] in register and papers['papers'][item['pdf']]['b64'][8:] in register
    targets=[ROOT/'backend/classroom.py',ROOT/'.env.example',ROOT/'frontend/index.html',*ASSETS.rglob('*.js')]
    for path in targets:
        assert not re.search(r'tianditu|/api/map/tiles|天地图',path.read_text(),re.I),path
    print('PASS catalog',len(items),'archive records',len(rows('archive-122.csv')),'inner references',refs)
    print('PASS 8 lessons, 12 teaching plates, classroom excerpts, no online tile API',Counter(x['kind'] for x in items))
if __name__=='__main__':main()
