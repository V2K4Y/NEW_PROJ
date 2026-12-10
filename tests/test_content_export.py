"""Test the inline handler without importing the legacy application's startup."""
import asyncio
import base64
import hashlib
import hmac
import importlib.util
import json
import os
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    'inline_export_measurement', str(ROOT / 'scripts/estimate_export_manifest.py'))
measurement = importlib.util.module_from_spec(spec)
spec.loader.exec_module(measurement)
Handler = measurement.source_helpers()['handler_class']

def run_async(coroutine):
    return asyncio.get_event_loop().run_until_complete(coroutine)


class Connection:
    def __init__(self): self.queries = []; self.readonly = False
    def acquire(self): return self
    async def __aenter__(self): return self
    async def __aexit__(self, *args): pass
    def transaction(self, **kwargs):
        self.readonly = kwargs == {'readonly': True, 'isolation': 'serializable'}
        return self
    async def fetch(self, query, *args):
        self.queries.append((query, args))
        if 'eg_whitelabel_client_features' in query:
            return [{'meta_key': key} for key in ('ft_allow_e_library', 'ft_allow_video_course',
                    'ft_allow_live_classes', 'ft_allow_live_class_recording')]
        assert self.readonly
        if 'eg_1_users' in query:
            row = {'user_id': 1, 'user_name': 'Example', 'phone_verified': True, 'access_level': 0}
        else:
            row = {'course_id': 10, 'content_id': 24, 'folder_name': 'Course',
                   'parent_folder_name': None, 'file_name': 'Book',
                   'dropbox_file_path': 'static/media/wl_client/251995/book.pdf',
                   'dropbox_file_id': 'id:stored', 'dropbox_file_size': 2, 'active': False}
        return [{'export_record': json.dumps(row)}]
    async def fetchval(self, query, *args): return '{"tests":1}'
    async def cursor(self, query, *args, **kwargs):
        self.prefetch = kwargs['prefetch']
        for row in await self.fetch(query, *args):
            yield row


class InlineExportTests(unittest.TestCase):
    def make_handler(self, pool=None, dataset='e_library'):
        handler = Handler()
        handler.settings = {'pool': pool or Connection()}
        handler.eg_hosttable_prefix = 1
        handler.current_user = 2
        handler.current_user_name = 'Admin'
        handler.access_level = 5
        handler.request = types.SimpleNamespace(headers={'X-Requested-With': 'XMLHttpRequest'},
                                               protocol='http', host='localhost:8000')
        handler.set_header = lambda *args: None
        args = {'action': 'create_export', 'dataset_key': dataset, 'client_id': '999'}
        handler.get_body_argument = lambda name, default='': args.get(name, default)
        handler.write_api_response = lambda data, status=True, message=None, code=None, diagnostic=None: dict(
            {'data': data, 'ok': status, 'message': message, 'code': code},
            **({'diagnostic': diagnostic} if diagnostic is not None else {}))
        return handler

    def test_sql_build_upload_and_response_finish_inside_original_request(self):
        handler = self.make_handler()
        calls = []
        result = {'created': True, 'message': 'Export requested.', 'job': {'id': 'accepted', 'status': 'queued'}}
        async def send(route, body, manifest=None):
            self.assertTrue(handler.settings['pool'].readonly)
            self.assertTrue(hasattr(manifest, 'read'))
            manifest = manifest.read()
            row = json.loads(manifest.decode('utf-8'))[0]
            self.assertEqual(row['dropbox_file_path'], 'static/media/wl_client/251995/book.pdf')
            self.assertEqual(row['dropbox_file_id'], 'id:stored')
            self.assertEqual(row['file_name'], 'Book')
            self.assertIsNone(row['parent_folder_name'])
            self.assertIs(row['active'], False)
            self.assertEqual(body['client_id'], 1)
            self.assertEqual(body['manifest_sha256'], hashlib.sha256(manifest).hexdigest())
            self.assertEqual(body['source_record_count'], 1)
            calls.append(route)
            return result
        handler._request = send
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, {'EXPORT_MANIFEST_ROOT': directory}):
            response = run_async(handler.post())
            self.assertEqual(response['data']['created'], result['created'])
            self.assertEqual(response['data']['job']['id'], 'accepted')
            self.assertEqual(response['data']['message'], 'Export requested.')
            self.assertEqual(calls, ['/internal/exports/create-upload'])
            saved = list(Path(directory).glob('*.json'))
            self.assertEqual(len(saved), 1)
            self.assertEqual(json.loads(saved[0].read_text())[0]['dropbox_file_size'], 2)

    def test_empty_dataset_does_not_submit_an_export_job(self):
        class Empty(Connection):
            async def fetch(self, query, *args):
                if 'eg_whitelabel_client_features' in query: return await super().fetch(query, *args)
                return []
        handler = self.make_handler(Empty())
        async def send(*args): raise AssertionError('Empty datasets must not create a job')
        handler._request = send
        response = run_async(handler.post())
        self.assertFalse(response['ok'])
        self.assertEqual(response['message'], 'Unable to create export. Please try again.')
        self.assertNotIn('diagnostic', response)

    def test_test_series_is_accepted_before_the_source_query(self):
        handler = self.make_handler(dataset='test_series')
        export_id = '00000000-0000-4000-8000-000000000001'
        scheduled, statuses = [], []
        handler.set_status = statuses.append
        handler._schedule_test_series_export = lambda body, job_id: scheduled.append((body, job_id))

        async def reserve(route, body):
            self.assertEqual(route, '/internal/exports/test-series-create')
            self.assertEqual(body['dataset_key'], 'test_series')
            self.assertEqual(body['files'], [])
            self.assertEqual(body['client_id'], 1)
            return {'created': True, 'job': {'id': export_id, 'status': 'manifest_building'}}

        handler._test_series_request = reserve
        response = run_async(handler.post())
        self.assertTrue(response['ok'])
        self.assertEqual(statuses, [202])
        self.assertEqual(scheduled[0][1], export_id)
        self.assertFalse(any('row_to_json' in query for query, _ in handler.settings['pool'].queries))

    def test_test_series_reports_an_outdated_export_server_before_starting(self):
        handler = self.make_handler(dataset='test_series')
        handler._log_export_exception = lambda *args: None
        calls = []

        async def reserve(route, body):
            calls.append(route)
            raise Handler.ExportError('Not Found', 'upstream_http_404', 'export_server')

        handler._test_series_request = reserve
        response = run_async(handler.post())
        self.assertEqual(calls, ['/internal/exports/test-series-create'])
        self.assertFalse(response['ok'])
        self.assertNotIn('diagnostic', response)
        self.assertEqual(response['message'], 'Unable to create export. Please try again.')

    def test_test_series_upload_overlaps_fetching_and_finalizes_after_all_batches(self):
        row = {'test_id': 7, 'has_passage': True, 'has_sol_passage': True,
               'qdata': {'sec_details': [{'sec_id': 's', 'passages': {'p': {'1': 'Passage'}},
                                          'sec_questions': [{'qid': 'q', 'pid': 'p', 'spid': 'x'}]}]},
               'sol_passage': {'s': {'x': {'1': 'Solution passage'}}},
               'answer': {'s': {'q': {'1': [[0, 1], 'Explanation']}}}}
        export_id = '00000000-0000-4000-8000-000000000001'

        async def verify():
            started_upload = asyncio.Event()
            fetched_next = asyncio.Event()
            calls = []

            class Passages(Connection):
                async def cursor(self, query, *args, **kwargs):
                    assert self.readonly
                    assert 'ET.sol_passage' in query and args == (1,)
                    yield {'export_record': json.dumps(row)}
                    await started_upload.wait()
                    fetched_next.set()
                    yield {'export_record': json.dumps(dict(row, test_id=8))}

            handler = self.make_handler(Passages(), dataset='test_series')
            handler.MANIFEST_TEST_BATCH_ROWS = 1

            async def send(route, body, chunk=None):
                calls.append(route)
                if chunk is None:
                    self.assertEqual(body['chunk_count'], 2)
                    return {'job': {'id': export_id, 'status': 'queued'}}
                self.assertEqual(body['export_id'], export_id)
                self.assertEqual(body['source_record_count'], 1)
                self.assertEqual(body['manifest_bytes'], len(chunk))
                self.assertEqual(body['manifest_sha256'], hashlib.sha256(chunk).hexdigest())
                self.assertEqual(json.loads(chunk.decode('utf-8')), [dict(row, test_id=7 + body['sequence'])])
                if body['sequence'] == 0:
                    started_upload.set()
                    await fetched_next.wait()
                return {'accepted': True}

            handler._test_series_request = send
            result = await handler._transfer_test_series({'client_id': 1}, export_id)
            self.assertEqual(result['job']['status'], 'queued')
            self.assertEqual(calls, ['/internal/exports/test-series-chunk'] * 2 +
                             ['/internal/exports/%s/finalize' % export_id])

        run_async(asyncio.wait_for(verify(), timeout=3))

    def test_test_series_rejection_aborts_the_reservation_without_finalizing(self):
        handler = self.make_handler(dataset='test_series')
        export_id = '00000000-0000-4000-8000-000000000001'
        calls = []
        handler._log_export_exception = lambda *args: None

        async def send(route, body, chunk=None):
            calls.append(route)
            if chunk is not None:
                return {'accepted': False}
            self.assertEqual(body['transfer_failure'], {
                'source': 'export_server', 'stage': 'test_series_transfer',
                'code': 'invalid_export_server_response',
            })
            return {'accepted': True}

        handler._test_series_request = send
        run_async(asyncio.wait_for(handler._run_test_series_export(
            {'client_id': 1, 'request_id': 'request'}, export_id), timeout=3))
        self.assertEqual(calls, ['/internal/exports/test-series-chunk',
                                 '/internal/exports/%s/abort' % export_id])

    def test_test_series_rejection_identifies_chunk_record_and_test(self):
        row = {'test_id': 87440, 'test_name': 'Test'}
        export_id = '00000000-0000-4000-8000-000000000001'

        class OneTest(Connection):
            async def cursor(self, query, *args, **kwargs):
                yield {'export_record': json.dumps(row)}

        handler = self.make_handler(OneTest(), dataset='test_series')
        handler._log_export_exception = lambda *args: None
        aborted = []

        async def send(route, body, chunk=None):
            if chunk is not None:
                raise Handler.ExportError('Rejected', 'invalid_test_record', 'export_server', {
                    'export_server_stage': 'manifest_import', 'field': 'qdata',
                    'reason': 'missing_question_language', 'record_index': 1})
            aborted.append(body['transfer_failure'])
            return {'accepted': True}

        handler._test_series_request = send
        run_async(asyncio.wait_for(handler._run_test_series_export(
            {'client_id': 1, 'request_id': 'request'}, export_id), timeout=3))
        self.assertEqual(aborted, [{
            'source': 'export_server', 'stage': 'manifest_import',
            'code': 'invalid_test_record', 'field': 'qdata',
            'reason': 'missing_question_language', 'record_index': 1,
            'chunk_sequence': 0, 'test_id': 87440,
        }])

    def test_ticket_request_uses_authenticated_client_and_returns_public_https_url(self):
        from uuid import uuid4
        handler = self.make_handler()
        export_id, part_id = str(uuid4()), str(uuid4())
        arguments = {'action': 'get_download_url', 'export_id': export_id, 'part_id': part_id, 'client_id': '999'}
        handler.get_body_argument = lambda name, default='': arguments.get(name, default)
        async def send(route, body, manifest=None):
            self.assertEqual(route, '/internal/exports/' + export_id + '/download-ticket')
            self.assertEqual(body['client_id'], 1)
            self.assertEqual(body['part_id'], part_id)
            return {'ticket': 'test.ticket', 'expires_in': 120}
        handler._request = send
        handler._config = lambda: ('https://exports.example.com', 'https://exports.example.com', '', '')
        response = run_async(handler.post())
        self.assertEqual(response['data']['url'], 'https://exports.example.com/api/v1/download/test.ticket')

    def test_source_failure_sends_no_upload_and_does_not_expose_exception(self):
        class Broken(Connection):
            async def fetch(self, query, *args):
                if 'eg_whitelabel_client_features' in query: return await super().fetch(query, *args)
                raise RuntimeError('PRIVATE_SOURCE_PASSWORD')
        handler = self.make_handler(Broken())
        async def send(*args): raise AssertionError('No request before source query finishes')
        handler._request = send
        with self.assertLogs('shaman.export', level='INFO') as captured:
            response = run_async(handler.post())
        self.assertFalse(response['ok'])
        self.assertNotIn('PRIVATE_SOURCE_PASSWORD', str(response) + '\n'.join(captured.output))
        self.assertNotIn('diagnostic', response)

    def test_export_server_failure_is_logged_without_api_diagnostic(self):
        handler = self.make_handler()
        logged = []
        handler._log_export_exception = lambda request_id, stage, error: logged.append((request_id, stage, error))
        async def reject(*args):
            raise Handler.ExportError('PRIVATE_UPSTREAM_DETAIL', 'invalid_file', 'export_server', {
                'export_server_stage': 'manifest_import', 'field': 'dropbox_file_path',
                'reason': 'absolute_path_required', 'record_index': 1})
        handler._request = reject
        with tempfile.TemporaryDirectory() as directory:
            filename = Path(directory) / 'manifest.json'
            payload = b'[{"record":1}]'
            filename.write_bytes(payload)
            async def prepared(*args):
                return {'filename': str(filename), 'count': 1, 'bytes': len(payload),
                        'sha256': hashlib.sha256(payload).hexdigest()}
            handler._build_manifest = prepared
            response = run_async(handler.post())
        self.assertFalse(response['ok'])
        self.assertEqual(response['message'], 'Unable to create export. Please try again.')
        self.assertNotIn('diagnostic', response)
        self.assertEqual(len(logged), 1)
        self.assertEqual(logged[0][1], 'export_server_request')
        self.assertEqual(str(logged[0][2]), 'PRIVATE_UPSTREAM_DETAIL')
        self.assertNotIn('PRIVATE_UPSTREAM_DETAIL', str(response))

    def test_status_get_keeps_support_id_and_hides_worker_diagnostic(self):
        handler = self.make_handler()
        handler.get_argument = lambda name, default='': 'get_status' if name == 'action' else default
        result = {'active_jobs': [], 'previous_exports': [{'id': 'failed-export', 'status': 'failed',
            'diagnostic': {'source': 'export_server', 'stage': 'source_processing',
                           'error_code': 'all_sources_unavailable', 'reason': 'source_records_failed',
                           'file_failures': [{'error_code': 'dropbox_file_missing', 'record_count': 58}]}}]}
        async def send(route, body, manifest=None):
            self.assertEqual(route, '/internal/exports/status')
            return result
        async def allowed(client_id):
            return ['e_library']
        handler._request = send
        handler._allowed_datasets = allowed
        response = run_async(handler.get())
        public = response['data']['previous_exports'][0]
        self.assertEqual(public['id'], 'failed-export')
        self.assertEqual(public['status'], 'failed')
        self.assertNotIn('diagnostic', public)
        self.assertNotIn('ownership_proof', public)

    def test_roles_and_origin_are_checked_before_query(self):
        for role in (6, 7, 8, 9):
            handler = self.make_handler(); handler.access_level = role
            self.assertFalse(run_async(handler.post())['ok'])
            self.assertEqual(handler.settings['pool'].queries, [])
        handler = self.make_handler()
        handler.request.headers['Origin'] = 'https://other.example'
        response = run_async(handler.post())
        self.assertFalse(response['ok'])
        self.assertNotIn('diagnostic', response)
        self.assertEqual(handler.settings['pool'].queries, [])

    def test_queries_match_requested_columns_and_filters(self):
        for query in Handler.MEDIA_QUERIES.values():
            self.assertIn('origin_wl_id=$1', query)
            self.assertIn('AS dropbox_file_id', query)
            self.assertNotIn('COALESCE', query)
            self.assertNotIn('NULLIF', query)
        self.assertNotIn('CVC.', Handler.MEDIA_QUERIES['video_courses'])
        self.assertIn('SLC.id AS schedule_id', Handler.MEDIA_QUERIES['live_classes'])
        self.assertIn('AS parent_folder_name', Handler.MEDIA_QUERIES['e_library'])
        self.assertNotIn('CDEB.origin_wl_id', Handler.MEDIA_QUERIES['e_library'])
        query, args = Handler._structured_query('users', 1)
        self.assertIn('phone_verified', query)
        self.assertNotIn('NOT IN', query)
        self.assertNotIn('LIMIT 5000', query.upper())
        self.assertEqual(args, [])
        test_query, _ = Handler._structured_query('test_series', 1)
        self.assertNotIn('LIMIT 300', test_query.upper())

    def test_empty_query_result_is_an_empty_json_array(self):
        class Empty(Connection):
            async def fetch(self, *args): return []
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, {'EXPORT_MANIFEST_ROOT': directory}):
            info = run_async(self.make_handler(Empty())._build_manifest(
                'video_courses', 1, '00000000-0000-4000-8000-000000000001'))
            self.assertEqual(Path(info['filename']).read_bytes(), b'[]')
            self.assertEqual(info['count'], 0)

    def test_structured_dataset_uses_cursor_and_disk_manifest(self):
        handler = self.make_handler(dataset='users')
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, {'EXPORT_MANIFEST_ROOT': directory}):
            info = run_async(handler._build_manifest('users', 1, '00000000-0000-4000-8000-000000000001'))
            payload = Path(info['filename']).read_bytes()
        self.assertEqual(info['count'], 1)
        self.assertEqual(info['bytes'], len(payload))
        self.assertEqual(info['sha256'], hashlib.sha256(payload).hexdigest())
        self.assertEqual(json.loads(payload.decode('utf-8'))[0]['user_id'], 1)
        self.assertEqual(handler.settings['pool'].prefetch, 500)
        self.assertIn('eg_1_users', handler.settings['pool'].queries[0][0])
        self.assertTrue(handler.settings['pool'].readonly)

    def test_signed_upload_preserves_exact_bytes_and_logs_safe_rejection_reason(self):
        sent = []
        class Stream:
            async def read(self, size):
                if hasattr(self, 'done'): return b''
                self.done = True
                return b'{"error":"invalid_file","stage":"manifest_validation","field":"file_name","reason":"too_long","recordIndex":2,"private":"SECRET_CONTENT"}'
        class Response:
            status = 400
            def __init__(self): self.content = Stream()
            async def __aenter__(self): return self
            async def __aexit__(self, *args): pass
        class Session:
            def __init__(self, **kwargs): pass
            async def __aenter__(self): return self
            async def __aexit__(self, *args): pass
            def post(self, url, **kwargs): sent.append(kwargs); return Response()
        fake = types.SimpleNamespace(ClientSession=Session)
        handler = self.make_handler()
        body = {'request_id': 'request', 'manifest_bytes': len(b'[{"record":1}]'),
                'manifest_sha256': hashlib.sha256(b'[{"record":1}]').hexdigest()}
        payload = b'[{"record":1}]'
        env = {'EXPORT_SERVICE_INTERNAL_URL': 'https://exports.example.com',
               'EXPORT_SERVICE_PUBLIC_URL': 'https://exports.example.com',
               'EXPORT_INTERNAL_TOKEN': 'a' * 32, 'EXPORT_HMAC_SECRET': 'b' * 32}
        with patch.dict(os.environ, env), patch.dict(sys.modules, {'aiohttp': fake}), self.assertLogs('shaman.export', level='INFO') as captured:
            with self.assertRaises(Handler.ExportError) as rejected:
                run_async(handler._request('/internal/exports/create-upload', body, payload))
        self.assertIn('file_name', str(rejected.exception))
        self.assertIn('too_long', str(rejected.exception))
        self.assertIn('record 2', str(rejected.exception))
        self.assertEqual(rejected.exception.details['export_server_stage'], 'manifest_validation')
        self.assertEqual(rejected.exception.details['field'], 'file_name')
        self.assertEqual(rejected.exception.details['reason'], 'too_long')
        self.assertEqual(rejected.exception.details['record_index'], 2)
        headers = sent[0]['headers']
        raw = base64.urlsafe_b64decode(headers['X-Export-Manifest'] + '==')
        expected = hmac.new(('b'*32).encode(), headers['X-Internal-Export-Timestamp'].encode() + b'.' +
                            headers['X-Internal-Export-Nonce'].encode() + b'.' + raw, hashlib.sha256).hexdigest()
        self.assertEqual(headers['X-Internal-Export-Signature'], expected)
        self.assertEqual(sent[0]['data'], payload)
        self.assertEqual(headers['Content-Type'], 'application/json')
        self.assertEqual(json.loads(raw.decode('utf-8'))['manifest_sha256'], hashlib.sha256(payload).hexdigest())
        logs = '\n'.join(captured.output)
        self.assertIn('invalid_file', logs)
        self.assertIn('too_long', logs)
        self.assertNotIn('SECRET_CONTENT', logs)
        self.assertNotIn('a'*32, logs)

    def test_cursor_exports_more_than_one_batch_without_full_fetch(self):
        class Many(Connection):
            async def fetch(self, *args):
                raise AssertionError('Manifest must use a cursor, not fetch-all')
            async def cursor(self, query, *args, **kwargs):
                self.prefetch = kwargs['prefetch']
                for index in range(1201):
                    yield {'export_record': json.dumps({'user_id': index, 'name': 'हिन्दी'})}
        handler = self.make_handler(Many())
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, {'EXPORT_MANIFEST_ROOT': directory}):
            info = run_async(handler._build_manifest('users', 1, '00000000-0000-4000-8000-000000000001'))
            payload = Path(info['filename']).read_bytes()
            self.assertEqual(len(json.loads(payload)), 1201)
            self.assertEqual(info['count'], 1201)
            self.assertEqual(info['sha256'], hashlib.sha256(payload).hexdigest())
            self.assertEqual(info['bytes'], len(payload))
            self.assertFalse(list(Path(directory).glob('*.part')))

    def test_cursor_failure_removes_partial_and_exposes_safe_diagnostic(self):
        class QueryError(Exception):
            sqlstate = '42703'
        class Broken(Connection):
            async def cursor(self, *args, **kwargs):
                yield {'export_record': '{"user_id":1}'}
                raise QueryError('PRIVATE_SQL_VALUE')
        handler = self.make_handler(Broken())
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, {'EXPORT_MANIFEST_ROOT': directory}):
            try:
                run_async(handler._build_manifest('users', 1, '00000000-0000-4000-8000-000000000001'))
            except QueryError as error:
                diagnostic = handler._failure_diagnostic(error, 'request', 'manifest_query')
            else:
                self.fail('Expected cursor failure')
            self.assertFalse(list(Path(directory).iterdir()))
        self.assertEqual(diagnostic['sqlstate'], '42703')
        self.assertEqual(diagnostic['error_type'], 'QueryError')
        self.assertIn('column', diagnostic['error_detail'])
        self.assertIn('error_location', diagnostic)
        self.assertNotIn('PRIVATE_SQL_VALUE', json.dumps(diagnostic))


if __name__ == '__main__': unittest.main()
