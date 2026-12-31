-- Keep chapter boundaries and event IDs, but remove private display names.
CREATE TRIGGER redact_deleted_goals AFTER UPDATE OF document ON user_data
WHEN EXISTS (SELECT value->>'id' FROM json_each(OLD.document,'$.goals')
 EXCEPT SELECT value->>'id' FROM json_each(NEW.document,'$.goals'))
BEGIN
 UPDATE planner_events SET goal_title=NULL
 WHERE user_id=NEW.user_id AND goal_title IS NOT NULL
 AND (CASE WHEN kind='milestone.practiced' THEN next_value ELSE entity_id END)
 IN (SELECT value->>'id' FROM json_each(OLD.document,'$.goals')
 EXCEPT SELECT value->>'id' FROM json_each(NEW.document,'$.goals'));

 UPDATE planner_events SET destination_title='Deleted goal'
 WHERE user_id=NEW.user_id AND destination_id IN (
 SELECT value->>'id' FROM json_each(OLD.document,'$.goals')
 EXCEPT SELECT value->>'id' FROM json_each(NEW.document,'$.goals'));

 INSERT INTO planner_events(user_id,version,kind,entity_id,previous_value,next_value)
 SELECT NEW.user_id,NEW.version,'goal.status',o.value->>'id','active','deleted'
 FROM json_each(OLD.document,'$.goals') o
 WHERE o.value->>'status'='active' AND NOT EXISTS (
 SELECT 1 FROM json_each(NEW.document,'$.goals') n WHERE n.value->>'id'=o.value->>'id');
END;
