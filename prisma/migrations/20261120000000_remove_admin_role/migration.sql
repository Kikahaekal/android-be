UPDATE `users`
SET `role` = 'user'
WHERE `role` = 'admin';

ALTER TABLE `users`
DROP COLUMN `role`;
