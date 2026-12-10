import { validateFile } from './repositories.js';
export const RELEASE = 'test-html-chunks-20261128-v14';
export function releaseContract() {
  validateFile({ source_file_id: 'release-probe', file_name: 'probe.pdf', folder_path: ['Probe'],
    dropbox_file_path: '/static/media/probe.pdf', file_size: 0 });
  return { release: RELEASE, dropboxLookup: 'dropbox_file_path', storedDropboxIdRequired: false, mediaUploadFormat: 'sql_rows_json', dropboxAuth: 'access_token', testSeriesFormat: 'html_per_language', testSeriesUpload: 'chunked_sql_rows_json' };
}
