-- =====================================================================
-- Fitness Coaching App - PostgreSQL schema (Neon)
--
-- The script can be run any number of times: it drops everything and
-- recreates it. It is executed automatically by web/scripts/db-setup.mjs
-- when the database is empty (or with `npm run db:reset`).
--
-- Sections
--   1. Users, roles, sessions, locations
--   2. Marketplace: trainer profiles, specialties, reviews, transformations
--   3. Subscriptions and payments
--   4. Workouts
--   5. Nutrition and progress
--   6. Check-ins and chat
--   7. Moderation (reports / tickets)
--   8. Functions and triggers
--   9. Views
-- =====================================================================

DROP VIEW IF EXISTS v_daily_nutrition, v_food_log_nutrients, v_current_nutrition_goal, v_monthly_revenue,
    v_set_performance CASCADE;

DROP TABLE IF EXISTS
    user_reports, messages, conversations, checkins,
    sessions, checkin_photos, checkin_schedules, body_weight_logs, nutrition_goals,
    food_logs, foods, set_logs, workout_exercises, workouts, exercises,
    payments, subscriptions, platform_settings, transformations, reviews,
    trainer_specialties, specialties, client_profiles, trainer_profiles,
    cities, users, roles
CASCADE;

DROP FUNCTION IF EXISTS distance_km, trg_reviews_require_subscription,
    trg_reviews_refresh_rating, trg_payments_split, trg_messages_sender_is_participant,
    trg_checkins_to_chat CASCADE;

-- pgcrypto: crypt()/gen_salt() create bcrypt hashes for the fixtures (seed.sql)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
-- pg_trgm: trigram index for fast "name contains ..." food search (see db/indexes.sql)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ---------------------------------------------------------------------
-- 1. USERS, ROLES, SESSIONS, LOCATIONS
-- ---------------------------------------------------------------------

-- The three roles: admin, trainer, client
CREATE TABLE roles (
    id    SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name  VARCHAR(20) NOT NULL UNIQUE
);

CREATE TABLE users (
    id             INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email          VARCHAR(255) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,          -- bcrypt hash, never the password
    full_name      VARCHAR(100) NOT NULL,
    role_id        SMALLINT NOT NULL REFERENCES roles(id),
    is_active      BOOLEAN NOT NULL DEFAULT TRUE,  -- deactivated users cannot log in
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_login_at  TIMESTAMPTZ,
    CONSTRAINT users_email_format    CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    CONSTRAINT users_email_lowercase CHECK (email = lower(email)),
    CONSTRAINT users_name_not_blank  CHECK (length(trim(full_name)) > 0)
);

-- Login sessions: the browser cookie holds a random token,
-- the database only stores its SHA-256 hash.
CREATE TABLE sessions (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  CHAR(64) NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ NOT NULL,
    CONSTRAINT sessions_expiry_after_creation CHECK (expires_at > created_at)
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

-- Cities with coordinates: used for the "distance" filter (Haversine formula)
CREATE TABLE cities (
    id      SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name    VARCHAR(80) NOT NULL,
    county  VARCHAR(80) NOT NULL,
    lat     NUMERIC(8,5) NOT NULL CHECK (lat BETWEEN -90 AND 90),
    lng     NUMERIC(8,5) NOT NULL CHECK (lng BETWEEN -180 AND 180),
    UNIQUE (name, county)
);

-- ---------------------------------------------------------------------
-- 2. MARKETPLACE
-- ---------------------------------------------------------------------

-- Trainer profile (1:1 with users)
CREATE TABLE trainer_profiles (
    user_id           INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    headline          VARCHAR(120) NOT NULL,
    bio               TEXT,
    city_id           SMALLINT NOT NULL REFERENCES cities(id),
    price_monthly     NUMERIC(8,2) NOT NULL CHECK (price_monthly > 0),
    years_experience  SMALLINT NOT NULL DEFAULT 0 CHECK (years_experience BETWEEN 0 AND 60),
    offers_online     BOOLEAN NOT NULL DEFAULT TRUE,
    offers_in_person  BOOLEAN NOT NULL DEFAULT FALSE,
    accepting_clients BOOLEAN NOT NULL DEFAULT TRUE,
    -- Denormalized from reviews (kept up to date by a trigger) so that
    -- filtering and sorting by rating does not need to aggregate reviews.
    rating_avg        NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (rating_avg BETWEEN 0 AND 5),
    rating_count      INT NOT NULL DEFAULT 0 CHECK (rating_count >= 0),
    CONSTRAINT trainer_offers_something CHECK (offers_online OR offers_in_person)
);

-- Client profile (1:1 with users)
CREATE TABLE client_profiles (
    user_id     INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    city_id     SMALLINT REFERENCES cities(id),
    birth_date  DATE CHECK (birth_date BETWEEN DATE '1900-01-01' AND CURRENT_DATE),
    sex         CHAR(1) CHECK (sex IN ('F', 'M')),
    height_cm   SMALLINT CHECK (height_cm BETWEEN 100 AND 250),
    goal        VARCHAR(20) NOT NULL DEFAULT 'maintain'
                CHECK (goal IN ('lose_fat', 'build_muscle', 'maintain', 'performance'))
);

CREATE TABLE specialties (
    id    SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name  VARCHAR(50) NOT NULL UNIQUE
);

-- M:N trainers <-> specialties
CREATE TABLE trainer_specialties (
    trainer_id    INT      NOT NULL REFERENCES trainer_profiles(user_id) ON DELETE CASCADE,
    specialty_id  SMALLINT NOT NULL REFERENCES specialties(id) ON DELETE CASCADE,
    PRIMARY KEY (trainer_id, specialty_id)
);

-- A client can review a trainer only once, and only if he was ever
-- subscribed to that trainer (checked by trigger trg_reviews_require_subscription).
CREATE TABLE reviews (
    id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id   INT NOT NULL REFERENCES client_profiles(user_id) ON DELETE CASCADE,
    trainer_id  INT NOT NULL REFERENCES trainer_profiles(user_id) ON DELETE CASCADE,
    rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment     TEXT CHECK (length(comment) <= 1000),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    hidden_at   TIMESTAMPTZ,              -- set by the admin (moderation): hidden, not deleted
    UNIQUE (client_id, trainer_id)
);

-- Before/after results shown on a trainer's public profile.
-- Only the file paths are stored; the images live on disk (web/uploads).
CREATE TABLE transformations (
    id                 INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    trainer_id         INT NOT NULL REFERENCES trainer_profiles(user_id) ON DELETE CASCADE,
    title              VARCHAR(100) NOT NULL,
    description        TEXT,
    duration_weeks     SMALLINT CHECK (duration_weeks BETWEEN 1 AND 260),
    before_photo_path  VARCHAR(255) NOT NULL,
    after_photo_path   VARCHAR(255) NOT NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    hidden_at          TIMESTAMPTZ           -- hidden by the admin (moderation)
);

-- ---------------------------------------------------------------------
-- 3. SUBSCRIPTIONS AND PAYMENTS
-- ---------------------------------------------------------------------

-- Platform-wide settings: exactly one row (id = 1), edited by the admin.
CREATE TABLE platform_settings (
    id                SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    commission_pct    NUMERIC(5,2) NOT NULL CHECK (commission_pct BETWEEN 0 AND 100),
    tools_only_price  NUMERIC(8,2) NOT NULL CHECK (tools_only_price > 0),
    currency          CHAR(3) NOT NULL DEFAULT 'RON',
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- WITH_TRAINER: the client pays a trainer (trainer_id required)
-- TOOLS_ONLY:   access to the tools without a trainer (trainer_id NULL)
CREATE TABLE subscriptions (
    id                  INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id           INT NOT NULL REFERENCES client_profiles(user_id) ON DELETE RESTRICT,
    trainer_id          INT REFERENCES trainer_profiles(user_id) ON DELETE RESTRICT,
    type                VARCHAR(15) NOT NULL CHECK (type IN ('WITH_TRAINER', 'TOOLS_ONLY')),
    status              VARCHAR(10) NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active', 'cancelled', 'expired')),
    price_monthly       NUMERIC(8,2) NOT NULL CHECK (price_monthly > 0),  -- price at signup
    started_at          DATE NOT NULL DEFAULT CURRENT_DATE,
    current_period_end  DATE NOT NULL,
    cancelled_at        TIMESTAMPTZ,
    CONSTRAINT subs_period_ok CHECK (current_period_end > started_at),
    CONSTRAINT subs_type_matches_trainer CHECK (
        (type = 'WITH_TRAINER' AND trainer_id IS NOT NULL) OR
        (type = 'TOOLS_ONLY'   AND trainer_id IS NULL)
    ),
    CONSTRAINT subs_cancel_consistent CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);

-- A client has at most ONE active subscription (partial unique index)
CREATE UNIQUE INDEX subscriptions_one_active_per_client
    ON subscriptions (client_id) WHERE status = 'active';

-- Each monthly payment. The commission percentage and the split are stored
-- at payment time (filled by trigger trg_payments_split), so changing the
-- commission later never rewrites old payments.
CREATE TABLE payments (
    id                   INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subscription_id      INT NOT NULL REFERENCES subscriptions(id) ON DELETE RESTRICT,
    amount               NUMERIC(8,2) NOT NULL CHECK (amount > 0),
    platform_fee_pct     NUMERIC(5,2) NOT NULL CHECK (platform_fee_pct BETWEEN 0 AND 100),
    platform_fee_amount  NUMERIC(8,2) NOT NULL CHECK (platform_fee_amount >= 0),
    trainer_amount       NUMERIC(8,2) NOT NULL CHECK (trainer_amount >= 0),
    period_start         DATE NOT NULL,
    period_end           DATE NOT NULL,
    paid_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT payments_split_ok  CHECK (platform_fee_amount + trainer_amount = amount),
    CONSTRAINT payments_period_ok CHECK (period_end > period_start),
    UNIQUE (subscription_id, period_start)          -- a period is paid only once
);

-- ---------------------------------------------------------------------
-- 4. WORKOUTS
-- ---------------------------------------------------------------------

-- Shared exercise library (fixtures + exercises added by trainers)
CREATE TABLE exercises (
    id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name          VARCHAR(100) NOT NULL UNIQUE,
    muscle_group  VARCHAR(20) NOT NULL
                  CHECK (muscle_group IN ('chest','back','legs','glutes','shoulders','arms','core','cardio')),
    equipment     VARCHAR(30) NOT NULL DEFAULT 'bodyweight',
    created_by    INT REFERENCES users(id) ON DELETE SET NULL,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE
);

-- A workout for one client on one date.
-- trainer_id NULL = the client created it himself (TOOLS_ONLY plan).
CREATE TABLE workouts (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id       INT NOT NULL REFERENCES client_profiles(user_id) ON DELETE CASCADE,
    trainer_id      INT REFERENCES trainer_profiles(user_id) ON DELETE SET NULL,
    name            VARCHAR(100) NOT NULL,
    scheduled_date  DATE NOT NULL,
    notes           TEXT,
    status          VARCHAR(10) NOT NULL DEFAULT 'planned'
                    CHECK (status IN ('planned', 'done', 'skipped')),
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT workouts_completed_consistent CHECK ((status = 'done') = (completed_at IS NOT NULL))
);

-- The exercises of a workout, in order, with the targets set by the trainer
CREATE TABLE workout_exercises (
    id                INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workout_id        INT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
    exercise_id       INT NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
    position          SMALLINT NOT NULL CHECK (position > 0),
    target_sets       SMALLINT NOT NULL CHECK (target_sets BETWEEN 1 AND 20),
    target_reps       SMALLINT NOT NULL CHECK (target_reps BETWEEN 1 AND 100),
    target_weight_kg  NUMERIC(6,2) CHECK (target_weight_kg >= 0),
    rest_seconds      SMALLINT CHECK (rest_seconds BETWEEN 0 AND 900),
    notes             VARCHAR(255),
    UNIQUE (workout_id, position)
);

-- What the client actually did in every set
CREATE TABLE set_logs (
    id                   INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workout_exercise_id  INT NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
    set_number           SMALLINT NOT NULL CHECK (set_number BETWEEN 1 AND 20),
    reps                 SMALLINT NOT NULL CHECK (reps BETWEEN 0 AND 100),
    weight_kg            NUMERIC(6,2) NOT NULL CHECK (weight_kg BETWEEN 0 AND 1000),
    logged_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (workout_exercise_id, set_number)
);

-- ---------------------------------------------------------------------
-- 5. NUTRITION AND PROGRESS
-- ---------------------------------------------------------------------

-- Shared food list, nutrition values per 100 g.
-- Any user can add foods; the admin can edit, hide (is_active) or delete them.
-- created_by NULL = from the fixtures.
CREATE TABLE foods (
    id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    brand         VARCHAR(60),
    kcal_100g     NUMERIC(6,1) NOT NULL CHECK (kcal_100g BETWEEN 0 AND 900),
    protein_100g  NUMERIC(5,1) NOT NULL CHECK (protein_100g >= 0),
    carbs_100g    NUMERIC(5,1) NOT NULL CHECK (carbs_100g >= 0),
    fat_100g      NUMERIC(5,1) NOT NULL CHECK (fat_100g >= 0),
    serving_g     NUMERIC(6,1) NOT NULL DEFAULT 100 CHECK (serving_g > 0),
    is_verified   BOOLEAN NOT NULL DEFAULT FALSE,   -- fixtures / approved by admin
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_by    INT REFERENCES users(id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- 100 g of food cannot contain more than 100 g of macronutrients
    CONSTRAINT foods_macros_max_100g CHECK (protein_100g + carbs_100g + fat_100g <= 100)
);
-- The same author cannot add the same food name twice (case-insensitive)
CREATE UNIQUE INDEX foods_unique_name_per_author
    ON foods (lower(name), COALESCE(brand, ''), COALESCE(created_by, 0));

-- Calorie tracker diary entries. Two kinds of entry:
--   food entry: food_id + grams (values computed from the food, per 100 g)
--   quick add:  quick_kcal (+ optional name and macros) typed directly, no food
CREATE TABLE food_logs (
    id             INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id      INT NOT NULL REFERENCES client_profiles(user_id) ON DELETE CASCADE,
    food_id        INT REFERENCES foods(id) ON DELETE RESTRICT,
    grams          NUMERIC(7,1) CHECK (grams > 0 AND grams <= 5000),
    quick_name     VARCHAR(60),
    quick_kcal     NUMERIC(6,1) CHECK (quick_kcal BETWEEN 0 AND 10000),
    quick_protein  NUMERIC(5,1) CHECK (quick_protein >= 0),
    quick_carbs    NUMERIC(5,1) CHECK (quick_carbs >= 0),
    quick_fat      NUMERIC(5,1) CHECK (quick_fat >= 0),
    meal_type      VARCHAR(10) NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
    log_date       DATE NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- exactly one of the two kinds: a food with grams, OR quick values (never both, never none)
    CONSTRAINT food_logs_food_or_quick CHECK (
        (food_id IS NOT NULL AND grams IS NOT NULL
         AND num_nonnulls(quick_name, quick_kcal, quick_protein, quick_carbs, quick_fat) = 0)
        OR
        (food_id IS NULL AND grams IS NULL AND quick_kcal IS NOT NULL)
    )
);

-- Calorie / macro goals. A new row starting at valid_from replaces the old
-- one from that date on, so the history of goals is kept.
-- set_by = the trainer, or the client himself on a TOOLS_ONLY plan.
CREATE TABLE nutrition_goals (
    id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id   INT NOT NULL REFERENCES client_profiles(user_id) ON DELETE CASCADE,
    set_by      INT REFERENCES users(id) ON DELETE SET NULL,
    kcal        INT NOT NULL CHECK (kcal BETWEEN 800 AND 6000),
    protein_g   INT NOT NULL CHECK (protein_g BETWEEN 0 AND 500),
    carbs_g     INT NOT NULL CHECK (carbs_g BETWEEN 0 AND 900),
    fat_g       INT NOT NULL CHECK (fat_g BETWEEN 0 AND 400),
    valid_from  DATE NOT NULL,
    UNIQUE (client_id, valid_from)
);

CREATE TABLE body_weight_logs (
    id         INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id  INT NOT NULL REFERENCES client_profiles(user_id) ON DELETE CASCADE,
    weight_kg  NUMERIC(5,2) NOT NULL CHECK (weight_kg BETWEEN 30 AND 300),
    log_date   DATE NOT NULL,
    note       VARCHAR(200),
    UNIQUE (client_id, log_date)                    -- one weigh-in per day
);

-- How often the client must upload check-in photos (set by the trainer)
CREATE TABLE checkin_schedules (
    id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id     INT NOT NULL UNIQUE REFERENCES client_profiles(user_id) ON DELETE CASCADE,
    trainer_id    INT NOT NULL REFERENCES trainer_profiles(user_id) ON DELETE CASCADE,
    every_n_days  SMALLINT NOT NULL CHECK (every_n_days BETWEEN 1 AND 60),
    start_date    DATE NOT NULL DEFAULT CURRENT_DATE
);

-- ---------------------------------------------------------------------
-- 6. CHECK-INS AND CHAT
-- ---------------------------------------------------------------------

-- A check-in = one submission: 1-3 photos + optional weight and note.
-- When it is inserted, trigger trg_checkins_to_chat posts it in the chat
-- with the client's current trainer.
CREATE TABLE checkins (
    id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id   INT NOT NULL REFERENCES client_profiles(user_id) ON DELETE CASCADE,
    weight_kg   NUMERIC(5,2) CHECK (weight_kg BETWEEN 30 AND 300),
    note        VARCHAR(500),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The photos of a check-in: only the file path is stored, the image is on disk
CREATE TABLE checkin_photos (
    id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    checkin_id  INT NOT NULL REFERENCES checkins(id) ON DELETE CASCADE,
    file_path   VARCHAR(255) NOT NULL,
    pose        VARCHAR(5) NOT NULL CHECK (pose IN ('front', 'side', 'back')),
    UNIQUE (checkin_id, pose)                       -- one photo per pose per check-in
);

-- One conversation per (client, trainer) pair. The *_last_read_at columns
-- give the number of unread messages for each side.
CREATE TABLE conversations (
    id                    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id             INT NOT NULL REFERENCES client_profiles(user_id) ON DELETE CASCADE,
    trainer_id            INT NOT NULL REFERENCES trainer_profiles(user_id) ON DELETE CASCADE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    client_last_read_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    trainer_last_read_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (client_id, trainer_id)
);

-- A message is text, a check-in, or both (the client's note under the photos).
-- trg_messages_sender_is_participant: only the client or the trainer of the conversation can write.
CREATE TABLE messages (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conversation_id  INT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id        INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body             TEXT CHECK (length(trim(body)) BETWEEN 1 AND 2000),
    checkin_id       INT REFERENCES checkins(id) ON DELETE CASCADE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    hidden_at        TIMESTAMPTZ,            -- removed by the admin (moderation)
    CONSTRAINT messages_has_content CHECK (body IS NOT NULL OR checkin_id IS NOT NULL)
);

-- ---------------------------------------------------------------------
-- 7. MODERATION (reports / tickets)
-- ---------------------------------------------------------------------

-- A user reports ONE thing: an account, a review, a transformation or a chat message.
-- One nullable foreign key per kind of target (instead of a generic "target_id"
-- without a foreign key), and a CHECK that exactly one of them is filled.
-- The admin handles it like a ticket: open -> in_review -> resolved / dismissed.
CREATE TABLE user_reports (
    id                 INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reporter_id        INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reported_user_id   INT REFERENCES users(id) ON DELETE CASCADE,
    review_id          INT REFERENCES reviews(id) ON DELETE CASCADE,
    transformation_id  INT REFERENCES transformations(id) ON DELETE CASCADE,
    message_id         BIGINT REFERENCES messages(id) ON DELETE CASCADE,
    reason             VARCHAR(20) NOT NULL
                       CHECK (reason IN ('spam', 'inappropriate', 'harassment', 'fake', 'other')),
    details            VARCHAR(1000),
    status             VARCHAR(10) NOT NULL DEFAULT 'open'
                       CHECK (status IN ('open', 'in_review', 'resolved', 'dismissed')),
    resolution         VARCHAR(20)
                       CHECK (resolution IN ('content_hidden', 'account_deactivated', 'no_action')),
    admin_note         VARCHAR(1000),
    handled_by         INT REFERENCES users(id) ON DELETE SET NULL,
    handled_at         TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT reports_exactly_one_target
        CHECK (num_nonnulls(reported_user_id, review_id, transformation_id, message_id) = 1),
    CONSTRAINT reports_not_yourself CHECK (reporter_id <> reported_user_id),
    -- a closed ticket has a date and (if resolved) a resolution; an open one has neither
    CONSTRAINT reports_closed_consistent CHECK (
        (status IN ('resolved', 'dismissed')) = (handled_at IS NOT NULL)
        AND (resolution IS NULL OR status = 'resolved')
    )
);

-- The same user cannot report the same thing twice while the first report is still open
CREATE UNIQUE INDEX user_reports_one_open_per_target
    ON user_reports (reporter_id, COALESCE(reported_user_id, 0), COALESCE(review_id, 0),
                     COALESCE(transformation_id, 0), COALESCE(message_id, 0))
    WHERE status IN ('open', 'in_review');
-- The admin queue: tickets by status, oldest first
CREATE INDEX user_reports_status_idx ON user_reports (status, created_at);

-- Foreign-key indexes used by almost every page. The performance indexes
-- (measured with EXPLAIN ANALYZE in Stage 4) are in db/indexes.sql.
CREATE INDEX workouts_client_date_idx       ON workouts (client_id, scheduled_date);
CREATE INDEX workout_exercises_workout_idx  ON workout_exercises (workout_id);
CREATE INDEX checkins_client_created_idx    ON checkins (client_id, created_at);
CREATE INDEX checkin_photos_checkin_idx     ON checkin_photos (checkin_id);
CREATE INDEX conversations_trainer_idx      ON conversations (trainer_id);
CREATE INDEX subscriptions_trainer_idx      ON subscriptions (trainer_id) WHERE trainer_id IS NOT NULL;

-- ---------------------------------------------------------------------
-- 8. FUNCTIONS AND TRIGGERS
-- ---------------------------------------------------------------------

-- Great-circle distance in km between two points (Haversine formula).
-- IMMUTABLE: same input -> same output, so PostgreSQL may cache/inline it.
CREATE FUNCTION distance_km(lat1 NUMERIC, lng1 NUMERIC, lat2 NUMERIC, lng2 NUMERIC)
RETURNS NUMERIC
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
    SELECT round((2 * 6371 * asin(sqrt(
        power(sin(radians(lat2 - lat1) / 2), 2) +
        cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
    )))::numeric, 1)
$$;

-- A review is allowed only if the client has (or had) a subscription with the trainer.
CREATE FUNCTION trg_reviews_require_subscription() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM subscriptions
        WHERE client_id = NEW.client_id AND trainer_id = NEW.trainer_id
    ) THEN
        RAISE EXCEPTION 'Client % was never subscribed to trainer %', NEW.client_id, NEW.trainer_id
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER reviews_require_subscription
    BEFORE INSERT OR UPDATE OF client_id, trainer_id ON reviews
    FOR EACH ROW EXECUTE FUNCTION trg_reviews_require_subscription();

-- Keeps trainer_profiles.rating_avg / rating_count in sync with reviews
-- (hidden reviews do not count; hiding a review is an UPDATE, so it fires too).
CREATE FUNCTION trg_reviews_refresh_rating() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    t INT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        CASE WHEN TG_OP <> 'INSERT' THEN OLD.trainer_id END,
        CASE WHEN TG_OP <> 'DELETE' THEN NEW.trainer_id END
    ] LOOP
        CONTINUE WHEN t IS NULL;
        UPDATE trainer_profiles tp
        SET rating_avg   = COALESCE(r.avg, 0),
            rating_count = r.cnt
        FROM (SELECT round(avg(rating), 2) AS avg, count(*) AS cnt
              FROM reviews WHERE trainer_id = t AND hidden_at IS NULL) r
        WHERE tp.user_id = t;
    END LOOP;
    RETURN NULL;   -- AFTER trigger: the return value is ignored
END $$;

CREATE TRIGGER reviews_refresh_rating
    AFTER INSERT OR UPDATE OR DELETE ON reviews
    FOR EACH ROW EXECUTE FUNCTION trg_reviews_refresh_rating();

-- Fills the commission split of a new payment:
--   WITH_TRAINER -> platform_settings.commission_pct goes to the platform
--   TOOLS_ONLY   -> 100% goes to the platform
CREATE FUNCTION trg_payments_split() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    sub_type VARCHAR(15);
BEGIN
    SELECT type INTO sub_type FROM subscriptions WHERE id = NEW.subscription_id;

    IF NEW.platform_fee_pct IS NULL THEN
        IF sub_type = 'TOOLS_ONLY' THEN
            NEW.platform_fee_pct := 100;
        ELSE
            SELECT commission_pct INTO NEW.platform_fee_pct FROM platform_settings WHERE id = 1;
        END IF;
    END IF;

    NEW.platform_fee_amount := round(NEW.amount * NEW.platform_fee_pct / 100, 2);
    NEW.trainer_amount      := NEW.amount - NEW.platform_fee_amount;
    RETURN NEW;
END $$;

CREATE TRIGGER payments_split
    BEFORE INSERT ON payments
    FOR EACH ROW EXECUTE FUNCTION trg_payments_split();

-- Only a participant of the conversation can send a message in it.
-- (A CHECK constraint cannot read another table, so this is a trigger.)
CREATE FUNCTION trg_messages_sender_is_participant() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM conversations
        WHERE id = NEW.conversation_id AND NEW.sender_id IN (client_id, trainer_id)
    ) THEN
        RAISE EXCEPTION 'User % is not part of conversation %', NEW.sender_id, NEW.conversation_id
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER messages_sender_is_participant
    BEFORE INSERT OR UPDATE OF sender_id, conversation_id ON messages
    FOR EACH ROW EXECUTE FUNCTION trg_messages_sender_is_participant();

-- A new check-in is posted automatically in the chat with the client's
-- current trainer (if he has one): the conversation is created if needed.
CREATE FUNCTION trg_checkins_to_chat() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_trainer INT;
    v_conversation INT;
BEGIN
    SELECT trainer_id INTO v_trainer
    FROM subscriptions
    WHERE client_id = NEW.client_id AND status = 'active' AND trainer_id IS NOT NULL;

    IF v_trainer IS NULL THEN
        RETURN NULL;                   -- tools-only client: no chat
    END IF;

    INSERT INTO conversations (client_id, trainer_id, created_at)
    VALUES (NEW.client_id, v_trainer, NEW.created_at)
    ON CONFLICT (client_id, trainer_id) DO NOTHING;

    SELECT id INTO v_conversation FROM conversations
    WHERE client_id = NEW.client_id AND trainer_id = v_trainer;

    INSERT INTO messages (conversation_id, sender_id, body, checkin_id, created_at)
    VALUES (v_conversation, NEW.client_id, NEW.note, NEW.id, NEW.created_at);
    RETURN NULL;                       -- AFTER trigger
END $$;

CREATE TRIGGER checkins_to_chat
    AFTER INSERT ON checkins
    FOR EACH ROW EXECUTE FUNCTION trg_checkins_to_chat();

-- ---------------------------------------------------------------------
-- 9. VIEWS
-- ---------------------------------------------------------------------

-- Every diary entry with its calories and macros, for both kinds of entry
-- (food x grams, or quick add). All nutrition queries read from this view,
-- so the formula exists in one place only.
CREATE VIEW v_food_log_nutrients AS
SELECT fl.id, fl.client_id, fl.log_date, fl.meal_type, fl.created_at, fl.food_id, fl.grams,
       (fl.food_id IS NULL)                                      AS is_quick,
       COALESCE(f.name, fl.quick_name, 'Quick add')              AS name,
       f.brand,
       COALESCE(f.kcal_100g    * fl.grams / 100, fl.quick_kcal)        AS kcal,
       COALESCE(f.protein_100g * fl.grams / 100, fl.quick_protein, 0)  AS protein,
       COALESCE(f.carbs_100g   * fl.grams / 100, fl.quick_carbs, 0)    AS carbs,
       COALESCE(f.fat_100g     * fl.grams / 100, fl.quick_fat, 0)      AS fat
FROM food_logs fl
LEFT JOIN foods f ON f.id = fl.food_id;

-- Calories and macros eaten per client per day
CREATE VIEW v_daily_nutrition AS
SELECT client_id,
       log_date,
       round(sum(kcal))        AS kcal,
       round(sum(protein), 1)  AS protein_g,
       round(sum(carbs), 1)    AS carbs_g,
       round(sum(fat), 1)      AS fat_g,
       count(*)                AS entries
FROM v_food_log_nutrients
GROUP BY client_id, log_date;

-- Every logged set with its estimated one-rep max (Epley formula:
-- e1RM = weight x (1 + reps / 30)). Used for the personal records.
CREATE VIEW v_set_performance AS
SELECT w.client_id, we.exercise_id, w.id AS workout_id, w.scheduled_date,
       sl.id AS set_log_id, sl.set_number, sl.reps, sl.weight_kg,
       round(sl.weight_kg * (1 + sl.reps / 30.0), 1) AS e1rm
FROM set_logs sl
JOIN workout_exercises we ON we.id = sl.workout_exercise_id
JOIN workouts w           ON w.id = we.workout_id
WHERE sl.reps > 0 AND sl.weight_kg > 0;

-- The goal in force today for every client (latest valid_from <= today)
CREATE VIEW v_current_nutrition_goal AS
SELECT DISTINCT ON (client_id) *
FROM nutrition_goals
WHERE valid_from <= CURRENT_DATE
ORDER BY client_id, valid_from DESC;

-- Revenue per month: gross, platform commission and trainer payouts
CREATE VIEW v_monthly_revenue AS
SELECT date_trunc('month', p.paid_at)::date  AS month,
       s.type                                AS subscription_type,
       count(*)                              AS payments,
       sum(p.amount)                         AS gross,
       sum(p.platform_fee_amount)            AS platform_fees,
       sum(p.trainer_amount)                 AS trainer_payouts
FROM payments p
JOIN subscriptions s ON s.id = p.subscription_id
GROUP BY 1, 2;
