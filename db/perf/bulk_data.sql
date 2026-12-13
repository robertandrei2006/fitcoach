-- =====================================================================
-- Stage 4: bulk test data for the performance measurements.
-- Run with `npm run perf:bulk`, remove with `npm run perf:cleanup`.
-- All bulk users have emails ending in @perf.test so they can be deleted.
--
-- Volume: 2,000 trainers, 2,000 clients, ~20,000 foods, ~900,000 diary
-- entries, 50,000 subscriptions / payments / reviews / conversations, ~300,000 messages.
-- =====================================================================

CREATE FUNCTION pg_temp.rnd(key TEXT) RETURNS NUMERIC
LANGUAGE sql IMMUTABLE AS $$ SELECT (abs(hashtext(key)) % 10000) / 10000.0 $$;

-- Bulk users (the password hash is not valid: these accounts cannot log in)
INSERT INTO users (email, password_hash, full_name, role_id)
SELECT 'bulk.trainer' || n || '@perf.test', 'x', 'Bulk Trainer ' || n, (SELECT id FROM roles WHERE name = 'trainer')
FROM generate_series(1, 2000) n;

INSERT INTO users (email, password_hash, full_name, role_id)
SELECT 'bulk.client' || n || '@perf.test', 'x', 'Bulk Client ' || n, (SELECT id FROM roles WHERE name = 'client')
FROM generate_series(1, 2000) n;

INSERT INTO trainer_profiles (user_id, headline, city_id, price_monthly, years_experience, offers_online, offers_in_person, accepting_clients)
SELECT u.id, 'Bulk trainer profile',
       (SELECT min(id) FROM cities) + (u.id % (SELECT count(*) FROM cities))::int,
       80 + (u.id % 30) * 10, u.id % 20, TRUE, u.id % 2 = 0, u.id % 10 <> 0
FROM users u WHERE u.email LIKE 'bulk.trainer%@perf.test';

INSERT INTO client_profiles (user_id, city_id, goal)
SELECT u.id, (SELECT min(id) FROM cities) + (u.id % (SELECT count(*) FROM cities))::int,
       (ARRAY['lose_fat', 'build_muscle', 'maintain', 'performance'])[1 + u.id % 4]
FROM users u WHERE u.email LIKE 'bulk.client%@perf.test';

-- ~20,000 extra foods (as if added by users)
INSERT INTO foods (name, kcal_100g, protein_100g, carbs_100g, fat_100g, created_by)
SELECT (ARRAY['Chicken','Rice','Yogurt','Bread','Cheese','Pasta','Salad','Soup','Beef','Bar'])[1 + n % 10]
         || ' variant ' || n,
       50 + n % 400, n % 30, n % 50, n % 20,
       (SELECT id FROM users WHERE email = 'bulk.client' || (1 + n % 2000) || '@perf.test')
FROM generate_series(1, 20000) n;

-- ~900,000 diary entries: 2,000 clients x 150 days x 3 entries
INSERT INTO food_logs (client_id, food_id, grams, meal_type, log_date)
SELECT c.user_id,
       (SELECT min(id) FROM foods) + floor(pg_temp.rnd(c.user_id || '-' || d || '-' || m) * 20000)::int,
       50 + (c.user_id + m * 37) % 250,
       (ARRAY['breakfast', 'lunch', 'dinner'])[m],
       CURRENT_DATE - d
FROM client_profiles c
JOIN users u ON u.id = c.user_id AND u.email LIKE 'bulk.client%@perf.test'
CROSS JOIN generate_series(0, 149) d
CROSS JOIN generate_series(1, 3) m;

-- 50,000 old (cancelled) subscriptions: each bulk client had 25 trainers.
-- They allow 50,000 reviews (the review trigger requires a subscription).
WITH t AS (SELECT user_id, row_number() OVER (ORDER BY user_id) - 1 AS rn
           FROM trainer_profiles tp JOIN users u ON u.id = tp.user_id AND u.email LIKE '%@perf.test'),
     c AS (SELECT user_id, row_number() OVER (ORDER BY user_id) - 1 AS rn
           FROM client_profiles cp JOIN users u ON u.id = cp.user_id AND u.email LIKE '%@perf.test')
INSERT INTO subscriptions (client_id, trainer_id, type, status, price_monthly, started_at, current_period_end, cancelled_at)
SELECT c.user_id, t.user_id, 'WITH_TRAINER', 'cancelled', 150,
       CURRENT_DATE - 30 * (k + 2), CURRENT_DATE - 30 * (k + 1), now() - (30 * (k + 1)) * interval '1 day'
FROM c CROSS JOIN generate_series(0, 24) k
JOIN t ON t.rn = (c.rn * 7 + k * 80) % 2000;

INSERT INTO payments (subscription_id, amount, period_start, period_end, paid_at)
SELECT s.id, s.price_monthly, s.started_at, s.current_period_end, s.started_at + interval '10 hours'
FROM subscriptions s JOIN users u ON u.id = s.client_id AND u.email LIKE '%@perf.test';

-- The rating trigger would recompute a trainer's average after EVERY row;
-- for a bulk insert it is disabled and the averages are computed once at the end.
ALTER TABLE reviews DISABLE TRIGGER reviews_refresh_rating;
INSERT INTO reviews (client_id, trainer_id, rating, comment, created_at)
SELECT s.client_id, s.trainer_id, 1 + floor(pg_temp.rnd('rv' || s.id) * 5)::int, 'Bulk review', s.current_period_end
FROM subscriptions s JOIN users u ON u.id = s.client_id AND u.email LIKE '%@perf.test';
ALTER TABLE reviews ENABLE TRIGGER reviews_refresh_rating;

-- Chat: one conversation per bulk (client, trainer) pair with 6 messages each (~300,000 messages)
INSERT INTO conversations (client_id, trainer_id, created_at)
SELECT DISTINCT s.client_id, s.trainer_id, s.started_at::timestamptz
FROM subscriptions s JOIN users u ON u.id = s.client_id AND u.email LIKE '%@perf.test'
ON CONFLICT DO NOTHING;

INSERT INTO messages (conversation_id, sender_id, body, created_at)
SELECT cv.id, CASE WHEN k % 2 = 0 THEN cv.client_id ELSE cv.trainer_id END,
       'Bulk message ' || k, cv.created_at + k * interval '1 hour'
FROM conversations cv
JOIN users u ON u.id = cv.client_id AND u.email LIKE '%@perf.test'
CROSS JOIN generate_series(1, 6) k;

UPDATE trainer_profiles tp SET rating_avg = r.avg, rating_count = r.cnt
FROM (SELECT trainer_id, round(avg(rating), 2) AS avg, count(*) AS cnt FROM reviews GROUP BY trainer_id) r
WHERE r.trainer_id = tp.user_id;

ANALYZE;
