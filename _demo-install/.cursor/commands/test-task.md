---
description: Delegate efficient targeted verification and create a durable test report
---

Read TASK-XXX and its verification plan. If it lacks test scope, stop and have the lead define it. Delegate to `test-engineer` in Verify or Create-tests mode, naming allowed test paths and forbidding product-code fixes.

Require: targeted check first, explicit timeouts, no new tools without approval, report under `lead/test-reports/`, task link, verdict, and proposed lesson for unexpected failure/rework.

The transition hook automatically places review-ready tasks in `lead/TEST_QUEUE.md`. Creating the report via `agent-kit.mjs report new` changes the queue row to `report_created`; `/task-close` changes it to `closed`.
