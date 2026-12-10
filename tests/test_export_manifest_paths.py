"""Verify the real media builder needs paths but no base configuration or file IDs."""
import asyncio
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('manifest_paths_under_test', ROOT / 'scripts/estimate_export_manifest.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class Connection:
    def transaction(self, **kwargs):
        assert kwargs == {'isolation': 'repeatable_read', 'readonly': True}
        return self

    async def __aenter__(self): return self
    async def __aexit__(self, *args): pass

    async def fetchval(self, *args):
        raise AssertionError('Media export must not load a Dropbox /Apps base')

    async def cursor(self, query, client_id, **kwargs):
        assert client_id == 1
        assert 'origin_wl_id=$1' in query
        assert 'AS dropbox_file_id' in query
        yield {'export_record': json.dumps({'course_id': 10, 'file_name': 'Book',
               'dropbox_file_path': '/Apps/existing/book.pdf',
               'dropbox_file_id': 'id:stored', 'dropbox_file_size': 2.5,
               'recording_enabled': False, 'meeting_scheduled_date': '2026-10-12T10:00:00',
               'study_material': None})}



class ManifestPathsTests(unittest.TestCase):
    def test_all_media_datasets_preserve_exact_query_rows(self):
        with tempfile.TemporaryDirectory() as directory:
            for dataset in ('e_library', 'video_courses', 'live_classes'):
                path = Path(directory) / (dataset + '.ndjson')
                result = asyncio.run(builder.build_manifest(Connection(), dataset, 1, path, 1048576, 10))
                item = json.loads(path.read_text(encoding='utf-8'))[0]
                self.assertEqual(item['dropbox_file_path'], '/Apps/existing/book.pdf')
                self.assertEqual(item['dropbox_file_id'], 'id:stored')
                self.assertEqual(item['file_name'], 'Book')
                self.assertIsNone(item['study_material'])
                self.assertIs(item['recording_enabled'], False)
                self.assertEqual(item['dropbox_file_size'], 2.5)
                self.assertEqual(result['source_record_count'], 1)
                self.assertEqual(result['manifest_bytes'], path.stat().st_size)


if __name__ == '__main__': unittest.main()
