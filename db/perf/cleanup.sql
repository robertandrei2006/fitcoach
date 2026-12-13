-- Removes the bulk performance data (users with emails ending in @perf.test)
DELETE FROM conversations WHERE client_id IN (SELECT id FROM users WHERE email LIKE '%@perf.test');
DELETE FROM reviews  WHERE client_id IN (SELECT id FROM users WHERE email LIKE '%@perf.test');
DELETE FROM payments WHERE subscription_id IN (SELECT s.id FROM subscriptions s JOIN users u ON u.id = s.client_id WHERE u.email LIKE '%@perf.test');
DELETE FROM subscriptions WHERE client_id IN (SELECT id FROM users WHERE email LIKE '%@perf.test');
DELETE FROM food_logs WHERE client_id IN (SELECT id FROM users WHERE email LIKE '%@perf.test');
DELETE FROM foods WHERE name LIKE '% variant %' AND created_by IN (SELECT id FROM users WHERE email LIKE '%@perf.test');
DELETE FROM users WHERE email LIKE '%@perf.test';
-- recompute ratings of the real trainers
UPDATE trainer_profiles tp SET rating_avg = COALESCE(r.avg, 0), rating_count = COALESCE(r.cnt, 0)
FROM (SELECT tp2.user_id, round(avg(rv.rating), 2) AS avg, count(rv.id) AS cnt
      FROM trainer_profiles tp2 LEFT JOIN reviews rv ON rv.trainer_id = tp2.user_id GROUP BY tp2.user_id) r
WHERE r.user_id = tp.user_id;
ANALYZE;
