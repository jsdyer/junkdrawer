import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from import_table import CONFIG, OUT, convert, render

SAMPLE = {'REF_DATE':'2011', 'VALUE':'23', 'STATUS':'', 'COORDINATE':'1.1', 'VECTOR':'v1391418420',
          'Electronic waste':'Had unwanted computers to dispose of', 'GEO':'Canada', 'DGUID':'2021A000011124',
          'UOM':'Percent', 'SCALAR_FACTOR':'units', 'DECIMALS':'0', 'SYMBOL':''}


class ImportTests(unittest.TestCase):
    def test_bad_archive_incomplete_duplicate_or_inconsistent_records_fail(self):
        with self.assertRaisesRegex(ValueError, 'Unreviewed'):
            render(b'')
        with self.assertRaisesRegex(ValueError, 'coverage'):
            convert([SAMPLE],CONFIG)
        for change in ({'STATUS':'F'}, {'VALUE':'101'}, {'VALUE':''}, {'STATUS':'?'}, {'UOM':'Number'}):
            with self.assertRaisesRegex(ValueError, 'record'):
                convert([{**SAMPLE, **change}],CONFIG)
        with self.assertRaisesRegex(ValueError,'duplicate'):
            convert([SAMPLE,SAMPLE],CONFIG)

    def test_row_order_tracks_source_without_changing_series(self):
        other = {**SAMPLE, 'REF_DATE':'2013', 'STATUS':'F', 'VALUE':''}
        config = {**CONFIG, 'counts':{'2011':1,'2013':1}}
        first = convert([SAMPLE,other],config)['points']
        last = convert([other,SAMPLE],config)['points']
        self.assertEqual(first[0][:-1],last[1][:-1])
        self.assertEqual([last[0][-1],last[1][-1]], [2,3])
        self.assertIsNone(last[0][4])

    def test_config_matches_output(self):
        archive = OUT.with_name('38100154-eng-2025-06-09.zip')
        self.assertEqual(render(archive.read_bytes()),OUT.read_text(encoding='utf-8'))
        release = json.loads(OUT.read_text())
        for field in ('published','default','source','rounds'):
            self.assertEqual(CONFIG[field],release[field])
        self.assertEqual(sum(CONFIG['counts'].values()),len(release['points']))
        self.assertEqual(len(set((r[0],r[1],r[2],r[3]) for r in release['points'])),len(release['points']))
