# TripSplit Security Specification

## Data Invariants
1. A trip sub-resource (member, expense, stop, settlement, activity) can only be read by current members of that trip.
2. Only trip Admins can modify trip settings, close/reopen a trip, or manage member roles/leave/reactivate/remove actions.
3. Closed trips (`status == 'closed'`) strictly reject all `create`, `update`, and `delete` writes on `expenses` and `stops`.
4. Non-admin members cannot self-promote to `admin` when joining via join code or updating records.
5. Only Admins can include ineligible members in `adminIncluded[]` on expenses.
6. Expenses can only be edited or deleted by their `createdBy` author or a trip Admin.
7. Global `list` on `/trips` and `/joinCodes` is forbidden; users list only their own `/users/{uid}/tripRefs` and resolve exact 6-char `/joinCodes/{code}` documents by ID.
8. PII (`email`) lives exclusively in `/users/{uid}` and is readable/writable only by the owning user.

## Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated read on `/trips/t1` -> PERMISSION_DENIED
2. Non-member read/list on `/trips/t1/expenses` -> PERMISSION_DENIED
3. List query on `/trips` or `/joinCodes` -> PERMISSION_DENIED
4. Self-join setting `role: 'admin'` -> PERMISSION_DENIED
5. Self-join with wrong `joinedViaCode` -> PERMISSION_DENIED
6. Non-admin updating `/trips/t1` status to `'closed'` -> PERMISSION_DENIED
7. Non-admin updating `/trips/t1/members/m1` role to `'admin'` -> PERMISSION_DENIED
8. Creating an expense on a `'closed'` trip -> PERMISSION_DENIED
9. Creating a stop on a `'closed'` trip -> PERMISSION_DENIED
10. Non-admin creating an expense with non-empty `adminIncluded: ['neha']` -> PERMISSION_DENIED
11. Non-author, non-admin deleting someone else's expense -> PERMISSION_DENIED
12. Shadow update injecting extra ghost field `isAdminHack: true` into expense or trip -> PERMISSION_DENIED
