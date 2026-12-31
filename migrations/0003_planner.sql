CREATE TABLE planner_backups (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 document TEXT NOT NULL,
 version INTEGER NOT NULL
);

CREATE TABLE planner_events (
 sequence INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 event_id TEXT NOT NULL DEFAULT (lower(hex(randomblob(16)))) UNIQUE,
 occurred_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 version INTEGER NOT NULL,
 kind TEXT NOT NULL,
 entity_id TEXT NOT NULL,
 previous_value TEXT,
 next_value TEXT
);
CREATE INDEX planner_history ON planner_events(user_id,sequence);

-- A failed history insert rolls the document update back with it.
CREATE TRIGGER planner_history_write AFTER UPDATE OF document ON user_data
WHEN json_extract(NEW.document,'$.schemaVersion') = 1
BEGIN
 INSERT INTO planner_backups(user_id,document,version)
 SELECT OLD.user_id,OLD.document,OLD.version
 WHERE json_type(OLD.document,'$.schemaVersion') IS NULL
 ON CONFLICT(user_id) DO NOTHING;

 INSERT INTO planner_events(user_id,version,kind,entity_id,previous_value,next_value)
 SELECT NEW.user_id,NEW.version,
 CASE WHEN o.value IS NULL THEN 'goal.created' ELSE 'goal.status' END,
 n.value->>'id',coalesce(o.value->>'status',CASE WHEN o.value IS NULL THEN NULL WHEN o.value->>'verified' THEN 'achieved' ELSE 'active' END),n.value->>'status'
 FROM json_each(NEW.document,'$.goals') n
 LEFT JOIN json_each(OLD.document,'$.goals') o ON (o.value->>'id')=(n.value->>'id')
 WHERE o.value IS NULL OR coalesce(o.value->>'status',CASE WHEN o.value->>'verified' THEN 'achieved' ELSE 'active' END) IS NOT (n.value->>'status');

 INSERT INTO planner_events(user_id,version,kind,entity_id,previous_value,next_value)
 SELECT NEW.user_id,NEW.version,'task.plan',n.value->>'id',o.value->>'plannedDate',n.value->>'plannedDate'
 FROM json_each(NEW.document,'$.tasks') n
 LEFT JOIN json_each(OLD.document,'$.tasks') o ON (o.value->>'id')=(n.value->>'id')
 WHERE (o.value IS NULL OR json_extract(OLD.document,'$.schemaVersion')=1)
 AND (o.value->>'plannedDate') IS NOT (n.value->>'plannedDate');
END;
