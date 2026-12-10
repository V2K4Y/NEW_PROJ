# WL Admin Content Export: Single-Route Implementation Guide

## Purpose

Add a job-based content-export panel to the authenticated `/wl_admin` home page. An authorised WL Admin can request one export at a time for their own client:

- Users
- Video courses
- Live-class recordings
- E-Library
- Test series

This document covers the dashboard/job-control phase only. The Tornado handler **must not** download Dropbox files or create ZIP archives during a browser request. The later remote export worker will claim the queued job and update the same job row.

## Final API Shape

There is only **one** route and the HTTP method plus `action` decide the operation.

| Method | Route | `action` | Purpose |
| --- | --- | --- | --- |
| `GET` | `/wl_admin/content_export` | `get_status` | Initial dashboard load and later polling. |
| `POST` | `/wl_admin/content_export` | `create_export` | Create one real export job. |
| `POST` | `/wl_admin/content_export` | `create_demo_export` | Development/staging-only dummy job. |

The browser sends only `dataset_key`. It never sends `client_id`, Dropbox paths, file IDs, remote paths, archive paths, or credentials.

```text
Browser
  GET /wl_admin/content_export?action=get_status
  POST /wl_admin/content_export (action=create_export, dataset_key=video_courses)
                 |
                 v
WLAdminContentExport
  self.current_user          -> authenticated requester
  self.eg_hosttable_prefix   -> trusted current client/tenant
                 |
                 v
eg_wl_admin_export_jobs
                 |
                 v
Future remote worker: builds manifest, downloads approved files, creates ZIP
```

## Implementation Order

### 1. Create the central job table

Create this as a normal database migration. Do not create it lazily from a request handler. It is deliberately a central table rather than `eg_<client_id>_*`: operations staff need a reliable audit trail, and the tenant boundary is the required `origin_wl_id` column.

```sql
CREATE TABLE eg_wl_admin_export_jobs (
    id UUID PRIMARY KEY,
    origin_wl_id INTEGER NOT NULL,
    requested_by_user_id INTEGER NOT NULL,

    dataset_key TEXT NOT NULL CHECK (
        dataset_key IN (
            'users',
            'video_courses',
            'live_classes',
            'e_library',
            'test_series'
        )
    ),

    status TEXT NOT NULL DEFAULT 'queued' CHECK (
        status IN (
            'queued',
            'manifest_building',
            'submitted_to_worker',
            'waiting_for_worker',
            'downloading',
            'packaging',
            'completed',
            'completed_with_warnings',
            'failed',
            'cancelled',
            'expired'
        )
    ),

    progress_percent SMALLINT NOT NULL DEFAULT 0 CHECK (
        progress_percent >= 0 AND progress_percent <= 100
    ),
    progress_text TEXT,
    manifest JSONB,
    archive_filename TEXT,
    archive_size_bytes BIGINT,
    archive_sha256 TEXT,
    download_expires_at TIMESTAMPTZ,
    failure_reason TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX eg_wl_admin_export_jobs_client_created_idx
    ON eg_wl_admin_export_jobs (origin_wl_id, created_at DESC);

CREATE INDEX eg_wl_admin_export_jobs_admin_created_idx
    ON eg_wl_admin_export_jobs (
        origin_wl_id,
        requested_by_user_id,
        created_at DESC
    );

-- Final database-level protection for the same data set.
CREATE UNIQUE INDEX eg_wl_admin_export_jobs_one_active_dataset_idx
    ON eg_wl_admin_export_jobs (origin_wl_id, dataset_key)
    WHERE status IN (
        'queued',
        'manifest_building',
        'submitted_to_worker',
        'waiting_for_worker',
        'downloading',
        'packaging'
    );
```

The handler also takes a PostgreSQL transaction advisory lock per client. This enforces the initial operational policy: **one active export total for one client**. It prevents one admin opening several tabs, or two admins of the same institution, from creating resource-heavy concurrent jobs.

### 2. Register one route

In `app.py`, directly after the existing `/wl_admin` route, add only:

```python
(r"/wl_admin/content_export", handlers.wl_admin.WLAdminContentExport),
```

### 3. Allow only high-privilege WL Admin roles

In `handlers/base.py`, add the handler to `USER_LEVEL_5['handlers.wl_admin']`:

```python
('WLAdminContentExport', {'get', 'post'}),
```

`userAccessByRole` then applies the existing login/session and role logic before the new handler executes. The handler uses `self.eg_hosttable_prefix`, not a client ID supplied by the user, for every read and write.

### 4. Add the Tornado handler

Add the code in the **Handler Code** section below to `handlers/wl_admin.py`, close to `HomePage` or `VideoCoursePackages`.

`handlers/wl_admin.py` already imports `os`, `uuid4`, `escape`, `BaseHandler`, and `userAccessByRole`, so no additional import is required for the shown code.

### 5. Add the dashboard card

In `template/wl_admin/homepage.html`, place the markup in the **Dashboard HTML** section below the existing “Recent Updates By EduGorilla” card, but before the closing tag of its right-side column:

```html
<div class="col-md-3 order-md-2 order-1">
```

This is directly right of the User Signup Trend graph on desktop and below the updates card, as requested.

### 6. Add dashboard JavaScript

Append the code in the **Dashboard JavaScript** section to `static/js/wl_admin/homepage.js`. Add one call to `initWLAdminContentExports()` inside the existing `init()` function.

The initial `GET` status call always happens on page load. A ten-second poll occurs only while there is an active job. No export status is stored in `localStorage`, because queued/active data must remain current.

### 7. Test before connecting the remote worker

Set this only in development/staging:

```text
WL_ADMIN_EXPORT_DEMO=1
```

Send `action=create_demo_export` to create a job with no actual files, Dropbox calls, tokens, or archive path. A second creation request for the same client returns the existing active job instead of making another one.

To demonstrate progress locally, update only a demo job:

```sql
UPDATE eg_wl_admin_export_jobs
SET
    status = 'downloading',
    progress_percent = 62,
    progress_text = 'Downloading 18 of 29 files.',
    updated_at = NOW()
WHERE id = '<demo-job-uuid>';
```

## Handler Code

```python
# Keep these module-level constants near the handler.
WL_ADMIN_EXPORT_DATASETS = {
    'users': 'Users',
    'video_courses': 'Video Courses',
    'live_classes': 'Live-Class Recordings',
    'e_library': 'E-Library',
    'test_series': 'Test Series'
}

WL_ADMIN_EXPORT_ACTIVE_STATUSES = [
    'queued',
    'manifest_building',
    'submitted_to_worker',
    'waiting_for_worker',
    'downloading',
    'packaging'
]

WL_ADMIN_EXPORT_FINISHED_STATUSES = [
    'completed',
    'completed_with_warnings',
    'failed',
    'cancelled',
    'expired'
]


class WLAdminContentExport(BaseHandler):
    '''
    Single-route job-control handler.

    GET  /wl_admin/content_export?action=get_status
    POST /wl_admin/content_export with action=create_export

    Important security boundary:
    self.eg_hosttable_prefix is server-derived from the authenticated host.
    Never use a client ID supplied by the browser.
    '''

    def getSerializedExportJob(self, row):
        return {
            'id': str(row['id']),
            'dataset_key': row['dataset_key'],
            'dataset_label': WL_ADMIN_EXPORT_DATASETS.get(row['dataset_key'], row['dataset_key']),
            'status': row['status'],
            'progress_percent': int(row['progress_percent'] or 0),
            'progress_text': row['progress_text'] or '',
            'archive_filename': row['archive_filename'],
            'archive_size_bytes': row['archive_size_bytes'],
            'failure_reason': row['failure_reason'],
            'created_at': row['created_at'],
            'completed_at': row['completed_at'],
            'download_expires_at': row['download_expires_at'],
            # Intentionally false until the authenticated download-stream
            # endpoint is implemented.
            'can_download': False
        }

    @userAccessByRole
    async def get(self):
        action = self.get_argument('action', None)

        if action == 'get_status':
            client_id = self.eg_hosttable_prefix
            admin_user_id = self.current_user

            async with self.settings['pool'].acquire() as connection:
                # Active jobs are visible for the current tenant because they
                # decide whether this client may start another export.
                q = '''
                    SELECT
                        id,
                        dataset_key,
                        status,
                        progress_percent,
                        progress_text,
                        archive_filename,
                        archive_size_bytes,
                        failure_reason,
                        created_at::TEXT,
                        completed_at::TEXT,
                        download_expires_at::TEXT
                    FROM eg_wl_admin_export_jobs
                    WHERE origin_wl_id = $1
                      AND status = ANY($2::TEXT[])
                    ORDER BY created_at ASC;
                '''
                db_result_active_jobs = await connection.fetch(
                    q,
                    client_id,
                    WL_ADMIN_EXPORT_ACTIVE_STATUSES
                )

                # Previous history is restricted to the current administrator.
                # Do not expose another admin's export history by default.
                q = '''
                    SELECT
                        id,
                        dataset_key,
                        status,
                        progress_percent,
                        progress_text,
                        archive_filename,
                        archive_size_bytes,
                        failure_reason,
                        created_at::TEXT,
                        completed_at::TEXT,
                        download_expires_at::TEXT
                    FROM eg_wl_admin_export_jobs
                    WHERE origin_wl_id = $1
                      AND requested_by_user_id = $2
                      AND status = ANY($3::TEXT[])
                    ORDER BY created_at DESC
                    LIMIT 10;
                '''
                db_result_previous_exports = await connection.fetch(
                    q,
                    client_id,
                    admin_user_id,
                    WL_ADMIN_EXPORT_FINISHED_STATUSES
                )

            active_jobs = [self.getSerializedExportJob(row) for row in db_result_active_jobs]
            previous_exports = [self.getSerializedExportJob(row) for row in db_result_previous_exports]
            can_create_export = len(active_jobs) == 0

            return self.write_api_response({
                'active_jobs': active_jobs,
                'previous_exports': previous_exports,
                'can_create_export': can_create_export,
                'disabled_reason': 'An export is already in progress for this client.' if active_jobs else None
            })

        return self.write_api_response('', False, 'Invalid export action.')

    @userAccessByRole
    async def post(self):
        # get_argument is intentionally used here as in existing WL Admin
        # form/AJAX handlers. It works with normal form-encoded $.post calls.
        action = self.get_argument('action', None)

        if action == 'create_export' or action == 'create_demo_export':
            dataset_key = self.get_argument('dataset_key', '').strip()

            if dataset_key not in WL_ADMIN_EXPORT_DATASETS:
                return self.write_api_response('', False, 'Invalid export dataset.')

            is_demo_export = action == 'create_demo_export'
            if is_demo_export and os.getenv('WL_ADMIN_EXPORT_DEMO') != '1':
                return self.write_api_response('', False, 'Demo exports are disabled.')

            client_id = self.eg_hosttable_prefix
            admin_user_id = self.current_user
            db_result_created_job = None
            db_result_existing_job = None

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Locks only this tenant while an export job is created.
                    # It prevents two browser tabs/admins passing the check at
                    # exactly the same time.
                    await connection.fetchval(
                        'SELECT pg_advisory_xact_lock($1);',
                        int(client_id)
                    )

                    # Initial policy: only one active content export per
                    # client. This is stricter than the partial unique index
                    # and protects Dropbox/remote-server capacity.
                    q = '''
                        SELECT
                            id,
                            dataset_key,
                            status,
                            progress_percent,
                            progress_text,
                            archive_filename,
                            archive_size_bytes,
                            failure_reason,
                            created_at::TEXT,
                            completed_at::TEXT,
                            download_expires_at::TEXT
                        FROM eg_wl_admin_export_jobs
                        WHERE origin_wl_id = $1
                          AND status = ANY($2::TEXT[])
                        ORDER BY created_at ASC
                        LIMIT 1
                        FOR UPDATE;
                    '''
                    db_result_existing_job = await connection.fetchrow(
                        q,
                        client_id,
                        WL_ADMIN_EXPORT_ACTIVE_STATUSES
                    )

                    if db_result_existing_job is None:
                        # Demo manifest has no real file data. The real worker
                        # later replaces this with server-built, tenant-filtered
                        # content metadata after the transaction commits.
                        manifest = escape.json_encode({
                            'demo': is_demo_export,
                            'dataset_key': dataset_key,
                            'files': []
                        })

                        q = '''
                            INSERT INTO eg_wl_admin_export_jobs (
                                id,
                                origin_wl_id,
                                requested_by_user_id,
                                dataset_key,
                                status,
                                progress_percent,
                                progress_text,
                                manifest
                            )
                            VALUES (
                                $1, $2, $3, $4,
                                'queued',
                                0,
                                'Waiting for export worker.',
                                $5::JSONB
                            )
                            RETURNING
                                id,
                                dataset_key,
                                status,
                                progress_percent,
                                progress_text,
                                archive_filename,
                                archive_size_bytes,
                                failure_reason,
                                created_at::TEXT,
                                completed_at::TEXT,
                                download_expires_at::TEXT;
                        '''
                        db_result_created_job = await connection.fetchrow(
                            q,
                            uuid4(),
                            client_id,
                            admin_user_id,
                            dataset_key,
                            manifest
                        )

            if db_result_existing_job is not None:
                existing_job = self.getSerializedExportJob(db_result_existing_job)

                # This is an expected response, not an HTTP failure. The UI
                # refreshes and displays the existing client job.
                return self.write_api_response({
                    'created': False,
                    'job': existing_job,
                    'message': '%s is already in progress.' % existing_job['dataset_label']
                })

            created_job = self.getSerializedExportJob(db_result_created_job)

            # Future durable dispatch point, after the transaction is complete:
            # await submitExportJobToRemoteWorker(str(created_job['id']), client_id)
            # Do not make Dropbox/ZIP work inside this Tornado request.

            return self.write_api_response({
                'created': True,
                'job': created_job,
                'message': '%s export has been queued.' % created_job['dataset_label']
            })

        return self.write_api_response('', False, 'Invalid export action.')
```

## Dashboard HTML

Insert this below “Recent Updates By EduGorilla” in `template/wl_admin/homepage.html`.

```html
<div class="card mt-3" id="wl_admin_export_panel">
    <div class="card-header text-center">
        <strong>Data Exports</strong>
    </div>
    <div class="card-body">
        <p class="small text-muted mb-2" id="wl_export_panel_message">
            Create a secure export of your client data.
        </p>

        <div id="wl_export_active_job" class="mb-3" style="display: none;">
            <div class="small font-weight-bold" id="wl_export_active_title"></div>
            <div class="progress mt-1" style="height: 8px;">
                <div id="wl_export_active_progress" class="progress-bar progress-bar-striped progress-bar-animated" role="progressbar" style="width: 0%;"></div>
            </div>
            <div class="small text-muted mt-1" id="wl_export_active_text"></div>
        </div>

        <div class="wl-export-actions">
            <button type="button" class="btn btn-outline-primary btn-sm js-content-export" data-dataset-key="users">Export Users</button>
            <button type="button" class="btn btn-outline-primary btn-sm js-content-export" data-dataset-key="video_courses">Export Video Courses</button>
            <button type="button" class="btn btn-outline-primary btn-sm js-content-export" data-dataset-key="live_classes">Export Live Recordings</button>
            <button type="button" class="btn btn-outline-primary btn-sm js-content-export" data-dataset-key="e_library">Export E-Library</button>
            <button type="button" class="btn btn-outline-primary btn-sm js-content-export" data-dataset-key="test_series">Export Test Series</button>
        </div>

        <div class="mt-3" id="wl_export_history_container" style="display: none;">
            <div class="small font-weight-bold mb-1">Your Previous Exports</div>
            <div class="table-responsive">
                <table class="table table-sm mb-0">
                    <tbody id="wl_export_history"></tbody>
                </table>
            </div>
        </div>
    </div>
</div>
```

Add this to the page's existing `<style>` block:

```css
.wl-export-actions {
    display: grid;
    gap: 8px;
}

.wl-export-actions .btn {
    text-align: left;
}

#wl_export_history td {
    font-size: 11px;
    padding: 4px 2px;
    vertical-align: top;
}
```

## Dashboard JavaScript

Append this to `static/js/wl_admin/homepage.js`.

```javascript
const WL_ADMIN_EXPORT_URL = '/wl_admin/content_export';
let wlAdminExportStatusTimer = null;
let wlAdminExportRequestInFlight = false;

function initWLAdminContentExports() {
    if (!$('#wl_admin_export_panel').length) {
        return;
    }

    $('.js-content-export').on('click', function() {
        createWLAdminContentExport(this);
    });

    refreshWLAdminContentExportStatus();
}

function refreshWLAdminContentExportStatus() {
    if (wlAdminExportRequestInFlight) {
        return;
    }

    wlAdminExportRequestInFlight = true;

    $.get(`${WL_ADMIN_EXPORT_URL}?action=get_status`, function(response) {
        const data = response && response.result ? response.result.data : null;

        if (!data) {
            $('#wl_export_panel_message').text(
                response && response.msg ? response.msg : 'Unable to load export status.'
            );
            return;
        }

        renderWLAdminContentExportStatus(data);
    }).fail(function() {
        $('#wl_export_panel_message').text('Unable to load export status. Please refresh the page.');
    }).always(function() {
        wlAdminExportRequestInFlight = false;
    });
}

function createWLAdminContentExport(buttonElement) {
    const $button = $(buttonElement);
    const datasetKey = $button.data('dataset-key');

    if (!datasetKey || $button.prop('disabled')) {
        return;
    }

    // Immediate UI feedback. Tornado/database locking is the authoritative
    // duplicate protection when several browser tabs submit together.
    $('.js-content-export').prop('disabled', true);
    $('#wl_export_panel_message').text('Creating export job...');

    $.post(WL_ADMIN_EXPORT_URL, {
        action: 'create_export',
        dataset_key: datasetKey
    }, function(response) {
        const data = response && response.result ? response.result.data : null;

        if (!data) {
            $('#wl_export_panel_message').text(
                response && response.msg ? response.msg : 'Unable to create export job.'
            );
            refreshWLAdminContentExportStatus();
            return;
        }

        $('#wl_export_panel_message').text(data.message || 'Export job updated.');
        refreshWLAdminContentExportStatus();
    }).fail(function() {
        $('#wl_export_panel_message').text('Unable to create export job. Please try again.');
        refreshWLAdminContentExportStatus();
    });
}

function renderWLAdminContentExportStatus(data) {
    const activeJobs = data.active_jobs || [];
    const previousExports = data.previous_exports || [];
    const canCreateExport = Boolean(data.can_create_export);

    $('.js-content-export').prop('disabled', !canCreateExport);

    if (canCreateExport) {
        $('#wl_export_panel_message').text('Create a secure export of your client data.');
    } else {
        $('#wl_export_panel_message').text(
            data.disabled_reason || 'An export is already in progress.'
        );
    }

    if (activeJobs.length) {
        const job = activeJobs[0];
        const progress = Math.max(0, Math.min(100, parseInt(job.progress_percent || 0, 10)));

        $('#wl_export_active_job').show();
        $('#wl_export_active_title').text(
            `${job.dataset_label}: ${formatWLAdminExportStatus(job.status)}`
        );
        $('#wl_export_active_progress')
            .css('width', `${progress}%`)
            .attr('aria-valuenow', progress);
        $('#wl_export_active_text').text(job.progress_text || `${progress}% complete`);

        startWLAdminContentExportPolling();
    } else {
        $('#wl_export_active_job').hide();
        stopWLAdminContentExportPolling();
    }

    renderWLAdminContentExportHistory(previousExports);
}

function renderWLAdminContentExportHistory(exportsData) {
    const $container = $('#wl_export_history_container');
    const $body = $('#wl_export_history');
    $body.empty();

    if (!exportsData.length) {
        $container.hide();
        return;
    }

    exportsData.forEach(function(job) {
        const $row = $('<tr>');
        const createdAt = formatWLAdminExportDate(job.created_at);

        $row.append(
            $('<td>').append(
                $('<div>').addClass('font-weight-bold').text(job.dataset_label),
                $('<div>').addClass('text-muted').text(createdAt)
            )
        );

        $row.append(
            $('<td>').addClass('text-right').append(
                $('<div>').text(formatWLAdminExportStatus(job.status)),
                job.failure_reason ? $('<div>').addClass('text-danger').text(job.failure_reason) : ''
            )
        );

        $body.append($row);
    });

    $container.show();
}

function startWLAdminContentExportPolling() {
    if (wlAdminExportStatusTimer !== null) {
        return;
    }

    wlAdminExportStatusTimer = window.setInterval(
        refreshWLAdminContentExportStatus,
        10000
    );
}

function stopWLAdminContentExportPolling() {
    if (wlAdminExportStatusTimer === null) {
        return;
    }

    window.clearInterval(wlAdminExportStatusTimer);
    wlAdminExportStatusTimer = null;
}

function formatWLAdminExportStatus(status) {
    const labels = {
        queued: 'Queued',
        manifest_building: 'Preparing file list',
        submitted_to_worker: 'Submitted to export worker',
        waiting_for_worker: 'Waiting for worker',
        downloading: 'Downloading files',
        packaging: 'Creating ZIP',
        completed: 'Completed',
        completed_with_warnings: 'Completed with warnings',
        failed: 'Failed',
        cancelled: 'Cancelled',
        expired: 'Expired'
    };

    return labels[status] || status;
}

function formatWLAdminExportDate(dateString) {
    if (!dateString) {
        return '';
    }

    const date = new Date(dateString);
    return Number.isNaN(date.getTime()) ? dateString : date.toLocaleString('en-IN');
}
```

Inside the existing `init()` function, add:

```javascript
initWLAdminContentExports();
```

## Behaviour Matrix

| Case | Dashboard result | Tornado/database result |
| --- | --- | --- |
| Initial load; no jobs | All export buttons enabled. | Status returns `can_create_export: true`. |
| Initial load; active job | All buttons disabled; progress shown. | Status returns active job and disable reason. |
| Same admin double-clicks | Browser disables immediately. | Advisory lock returns existing job; no duplicate row. |
| Two tabs or two tenant admins click | One job appears. | Advisory lock allows only the first creation. |
| Client starts another dataset while one runs | All buttons remain disabled. | Existing active client job is returned. |
| Previous successful/failed job | Previous exports table is shown. | Only the current admin's historical jobs are returned. |
| Worker is added later | Status updates from `queued` to completion state. | Worker updates progress fields; Tornado only reads them. |

## Next Integration Boundary

Once the remote worker is ready, add one durable dispatch call after the insert transaction commits. The worker receives only the job ID and server-derived tenant information, then performs the tenant-filtered manifest creation, Dropbox download, archive build, progress updates, and retention cleanup.

Do not move that work into `WLAdminContentExport.post`; blocking work there would delay Tornado's event loop and make the dashboard unreliable.
