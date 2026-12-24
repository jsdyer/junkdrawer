"""Convert a reviewed English StatCan archive to a compact static release."""
from collections import Counter
import csv
import hashlib
from io import BytesIO, TextIOWrapper
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / 'scripts/edition.json').read_text())
OUT = ROOT / 'web/data/households.json'


def convert(rows, config):
    devices = [dict(id=i, label=l, name=n, note=f, aliases=a) for i,l,n,f,a in config['devices']]
    actions = [dict(id=i, label=l, template=t, verb=v) for i,l,t,v in config['actions']]
    labels = {a['template'].format(d['name']): (di, ai)
              for di,d in enumerate(devices) for ai,a in enumerate(actions)}
    points, places, seen, counts = [], {}, set(), Counter()
    for line, row in enumerate(rows, 2):
        year, value, flag = row['REF_DATE'], row['VALUE'], row['STATUS']
        coord, vector = row['COORDINATE'], row['VECTOR']
        pid, col = coord.split('.')
        di, ai = labels[row['Electronic waste']]
        key = (pid, year, di, ai)
        place = dict(id=pid, label=row['GEO'], dguid=row['DGUID'])
        if (key in seen or places.setdefault(pid, place) != place or not place['label']
                or not re.fullmatch(r'v[0-9]+', vector) or not pid.isdigit() or not col.isdigit()
                or (row['UOM'], row['SCALAR_FACTOR'], row['DECIMALS']) != ('Percent','units','0')
                or row['SYMBOL'] or flag not in ('', 'E', 'F')
                or ((value == '') != (flag == 'F')) or (value and not 0 <= int(value) <= 100)):
            raise ValueError(f'Unexpected or duplicate record {line}')
        counts[year] += 1
        seen.add(key)
        points.append([pid, year, di, ai, int(value) if value else None, flag, vector, coord, line])
    if counts != config['counts']:
        raise ValueError(f'Unexpected year coverage {counts}')
    return dict(source=config['source'], archive=config['zip'], published=config['published'],
                default=config['default'], rounds=config['rounds'], devices=devices, actions=actions,
                years=sorted(counts, reverse=True), places=sorted(places.values(), key=lambda p:int(p['id'])),
                points=points)


def render(blob, config=CONFIG):
    if hashlib.sha256(blob).hexdigest() != config['sha256']:
        raise ValueError('Unreviewed archive. Check source, coverage and digest before importing.')
    with ZipFile(BytesIO(blob)) as archive:
        with TextIOWrapper(archive.open('38100154.csv'), encoding='utf-8-sig', newline='') as source:
            data = convert(csv.DictReader(source), config)
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n'


if __name__ == '__main__':
    text = render(Path(sys.argv[1]).read_bytes())
    OUT.parent.mkdir(exist_ok=True)
    tmp = OUT.with_suffix('.tmp')
    tmp.write_text(text, encoding='utf-8')
    tmp.replace(OUT)
    print('Wrote', OUT)
