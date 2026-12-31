ALTER TABLE planner_events ADD COLUMN goal_title TEXT;
ALTER TABLE planner_events ADD COLUMN destination_id TEXT;
ALTER TABLE planner_events ADD COLUMN destination_title TEXT;
ALTER TABLE planner_events ADD COLUMN active_after INTEGER;

-- The planner trigger runs after the versioned document update.
CREATE TRIGGER snapshot_goal_event AFTER INSERT ON planner_events
WHEN NEW.kind IN ('goal.created','goal.status','milestone.practiced')
BEGIN
 UPDATE planner_events SET
 goal_title=(SELECT value->>'title' FROM user_data,json_each(document,'$.goals')
 WHERE user_id=NEW.user_id AND value->>'id'=CASE WHEN NEW.kind='milestone.practiced' THEN NEW.next_value ELSE NEW.entity_id END),
 destination_id=(SELECT value->>'successorId' FROM user_data,json_each(document,'$.goals')
 WHERE user_id=NEW.user_id AND value->>'id'=NEW.entity_id AND NEW.next_value='changed'),
 active_after=(SELECT count(*) FROM user_data,json_each(document,'$.goals')
 WHERE user_id=NEW.user_id AND value->>'status'='active')
 WHERE sequence=NEW.sequence;
 UPDATE planner_events SET destination_title=(SELECT value->>'title' FROM user_data,json_each(document,'$.goals')
 WHERE user_id=NEW.user_id AND value->>'id'=planner_events.destination_id)
 WHERE sequence=NEW.sequence AND destination_id IS NOT NULL;
END;

CREATE INDEX direction_events ON planner_events(user_id,version,destination_id);
CREATE UNIQUE INDEX one_successor ON planner_events(user_id,entity_id) WHERE destination_id IS NOT NULL;

-- A legacy account starts at migration, not at a guessed creation date.
INSERT INTO planner_events(user_id,version,kind,entity_id,active_after)
SELECT u.user_id,u.version,'journey.start',u.user_id,count(*)
FROM user_data u,json_each(u.document,'$.goals') g
WHERE coalesce(g.value->>'status',CASE WHEN g.value->>'verified' THEN 'achieved' ELSE 'active' END)='active'
AND NOT EXISTS(SELECT 1 FROM planner_events e WHERE e.user_id=u.user_id AND e.kind IN ('goal.created','goal.status'))
GROUP BY u.user_id;

CREATE TRIGGER validate_result_photo BEFORE UPDATE OF document ON user_data
WHEN EXISTS (SELECT 1 FROM json_each(NEW.document,'$.goals') g WHERE g.value->>'resultId' IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM private_images i WHERE i.id=g.value->>'resultId' AND i.user_id=NEW.user_id))
BEGIN
 SELECT RAISE(ABORT,'Invalid achievement photo');
END;

DROP TRIGGER prune_private_images;
CREATE TRIGGER prune_private_images AFTER UPDATE OF document ON user_data
BEGIN
 DELETE FROM private_images WHERE user_id=NEW.user_id
 AND (created_at < datetime('now','-1 day') OR id IN (
 SELECT value->>'photoId' FROM json_each(OLD.document,'$.memories')
 UNION ALL SELECT value->>'coverId' FROM json_each(OLD.document,'$.goals')
 UNION ALL SELECT value->>'resultId' FROM json_each(OLD.document,'$.goals')
 ))
 AND NOT EXISTS (SELECT 1 FROM json_each(NEW.document,'$.memories') m WHERE m.value->>'photoId'=private_images.id)
 AND NOT EXISTS (SELECT 1 FROM json_each(NEW.document,'$.goals') g WHERE g.value->>'coverId'=private_images.id OR g.value->>'resultId'=private_images.id);
END;
