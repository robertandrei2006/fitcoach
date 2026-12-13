-- =====================================================================
-- Performance indexes (Stage 4)
--
-- Each index is justified by an EXPLAIN ANALYZE "before / after" measurement,
-- documented in docs/PERFORMANCE.md (reproduce with `npm run perf:explain`).
-- IF NOT EXISTS: the file is applied on every start and is safe to re-run.
-- =====================================================================

-- Q1. Food diary of one client for one day (the most frequent query in the app)
--     WHERE client_id = $1 AND log_date = $2  -> Seq Scan on food_logs without it
CREATE INDEX IF NOT EXISTS food_logs_client_date_idx ON food_logs (client_id, log_date);

-- Q2. Food search "name contains ..." (LIKE '%chick%' cannot use a B-tree index).
--     A trigram GIN index splits names into 3-letter pieces and supports LIKE/ILIKE.
CREATE INDEX IF NOT EXISTS foods_name_trgm_idx ON foods USING gin (lower(name) gin_trgm_ops);

-- Q3. "Which diary entries use this food?" - used when the admin deletes a food
--     (foreign key check) and by the food usage report.
CREATE INDEX IF NOT EXISTS food_logs_food_idx ON food_logs (food_id);

-- Q4. Reviews on a trainer profile, newest first
CREATE INDEX IF NOT EXISTS reviews_trainer_created_idx ON reviews (trainer_id, created_at DESC);

-- Q5. Revenue reports filtered by payment date
CREATE INDEX IF NOT EXISTS payments_paid_at_idx ON payments (paid_at);

-- Q6. Trainer search sorted by rating, only trainers accepting clients (partial index)
CREATE INDEX IF NOT EXISTS trainer_profiles_rating_idx
    ON trainer_profiles (rating_avg DESC, rating_count DESC) WHERE accepting_clients;

-- Q7. Chat: new messages of a conversation (the chat page asks every 4 seconds:
--     WHERE conversation_id = $1 AND id > $2 ORDER BY id). The composite index
--     returns them already ordered; without it every poll scans all messages.
CREATE INDEX IF NOT EXISTS messages_conversation_id_idx ON messages (conversation_id, id);
