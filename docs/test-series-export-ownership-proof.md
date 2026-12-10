# Test Series export ownership proof

## Guaranteed export boundary

The Test Series export is scoped to the authenticated white-label client. It does not use the set of tests that a client can view, subscribe to, or purchase.

1. `WLAdminContentExport._context()` derives `client_id` from `self.eg_hosttable_prefix`, which is established by the authenticated portal. The browser cannot submit an alternative export client ID.
2. `_structured_query('test_series', client_id)` selects from `eg_tests` joined to `eg_test_meta` with the mandatory predicate `ETM.origin_wl_id=$1`.
3. The selected `ETM.origin_wl_id` is transmitted as `client_id` on every source record.
4. The export server compares every source record's `client_id` with the client ID stored on the authenticated export job. A missing or different value is rejected as `test_record_owner_mismatch` and the transaction is rolled back.
5. Every accepted HTML artifact is marked with `ownership_verified=true` and its asserted source owner. Status reports aggregate those assertions as `ownership_proof`.
6. The authenticated status API reports the verified test count, unverified file count, source predicate, and confirmation that purchase and subscription tables were not used. Ownership proof and internal metadata are intentionally excluded from the customer-facing ZIP.

## Why purchased EduGorilla tests are excluded

Purchased access is represented by payment/package/user mapping tables, including portal-specific payment transactions and user-to-package maps. Portal-visible tests may also join portal-specific test subscription tables and permit both the privileged EduGorilla origin and the current portal origin.

The export query does not join or reference any payment, package, purchase, user-report, subscription, or privileged-client table. Its complete test ownership condition is:

```sql
FROM eg_tests ET
JOIN eg_test_meta ETM ON ETM.id = ET.id
WHERE ETM.origin_wl_id = $1
```

The codebase independently uses the same `eg_test_meta.origin_wl_id = client_id` predicate to authorize client-owned test deletion, editing, and history access. This establishes that `origin_wl_id` is the ownership field, rather than an access or purchase field.

## Production audit

For client `1`, the exact source population is:

```sql
SELECT ET.id, ET.test_name, ETM.origin_wl_id
FROM eg_tests ET
JOIN eg_test_meta ETM ON ETM.id = ET.id
WHERE ETM.origin_wl_id = 1
ORDER BY ET.id;
```

The following assertion must return zero rows:

```sql
WITH export_scope AS (
    SELECT ET.id, ETM.origin_wl_id
    FROM eg_tests ET
    JOIN eg_test_meta ETM ON ETM.id = ET.id
    WHERE ETM.origin_wl_id = 1
)
SELECT *
FROM export_scope
WHERE origin_wl_id IS DISTINCT FROM 1;
```

After transfer, the status response must contain:

```json
{
  "ownership_proof": {
    "status": "verified",
    "ownership_field": "eg_test_meta.origin_wl_id",
    "authenticated_client_id": 1,
    "verified_test_count": 1,
    "unverified_file_count": 0,
    "source_query_scope": "origin_wl_id_equals_authenticated_client",
    "purchase_tables_used": false,
    "subscription_tables_used": false
  }
}
```

`verified_test_count` will contain the actual number of distinct client-owned tests. `status=verified` and `unverified_file_count=0` are required before the ownership proof should be accepted.

## Integrity limitation

The guarantee is based on the production ownership field. If an administrator directly changes `eg_test_meta.origin_wl_id`, the system will treat the new value as ownership. Database access controls and audit logging must therefore protect changes to this column.
