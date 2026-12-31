CREATE TABLE private_images (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 jpeg TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX images_by_owner ON private_images(user_id,id);

CREATE TRIGGER validate_goal_cover BEFORE UPDATE OF document ON user_data
WHEN EXISTS (
 SELECT 1 FROM json_each(NEW.document,'$.goals') g
 WHERE g.value->>'coverId' IS NOT NULL AND NOT EXISTS (
 SELECT 1 FROM private_images i WHERE i.id=g.value->>'coverId' AND i.user_id=NEW.user_id
 ))
BEGIN
 SELECT RAISE(ABORT,'Invalid cover');
END;

CREATE UNIQUE INDEX first_practice ON planner_events(user_id,entity_id)
 WHERE kind='milestone.practiced';

CREATE TRIGGER record_practice AFTER UPDATE OF document ON user_data
WHEN json_extract(OLD.document,'$.schemaVersion')=1
BEGIN
 INSERT OR IGNORE INTO planner_events(user_id,version,kind,entity_id,next_value)
 SELECT NEW.user_id,NEW.version,'milestone.practiced',m.value->>'id',g.value->>'id'
 FROM json_each(NEW.document,'$.goals') g,json_each(g.value,'$.milestones') m
 WHERE EXISTS (SELECT 1 FROM json_each(m.value,'$.steps') s WHERE s.value->>'done')
 AND NOT EXISTS (
 SELECT 1 FROM json_each(OLD.document,'$.goals') og,json_each(og.value,'$.milestones') om,json_each(om.value,'$.steps') os
 WHERE om.value->>'id'=m.value->>'id' AND os.value->>'done'
 );
END;
