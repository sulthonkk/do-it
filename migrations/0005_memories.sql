CREATE TRIGGER validate_memory_photo BEFORE UPDATE OF document ON user_data
WHEN EXISTS (
 SELECT 1 FROM json_each(NEW.document,'$.memories') m
 WHERE m.value->>'photoId' IS NOT NULL AND NOT EXISTS (
 SELECT 1 FROM private_images i WHERE i.id=m.value->>'photoId' AND i.user_id=NEW.user_id
 ))
BEGIN
 SELECT RAISE(ABORT,'Invalid memory photo');
END;

-- Remove detached files atomically. Allow pending uploads in another tab to finish.
CREATE TRIGGER prune_private_images AFTER UPDATE OF document ON user_data
BEGIN
 DELETE FROM private_images
 WHERE user_id=NEW.user_id
 AND (created_at < datetime('now','-1 day') OR id IN (
 SELECT value->>'photoId' FROM json_each(OLD.document,'$.memories')
 UNION ALL SELECT value->>'coverId' FROM json_each(OLD.document,'$.goals')
 ))
 AND NOT EXISTS (SELECT 1 FROM json_each(NEW.document,'$.memories') m WHERE m.value->>'photoId'=private_images.id)
 AND NOT EXISTS (SELECT 1 FROM json_each(NEW.document,'$.goals') g WHERE g.value->>'coverId'=private_images.id);
END;
