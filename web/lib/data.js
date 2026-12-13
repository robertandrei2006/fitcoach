import { query, queryOne } from "./db";
import { today } from "./validate";

// ---------------------------------------------------------------------
// Read queries shared by pages and API routes.
// Every function receives ids that were already authorized by the caller.
// ---------------------------------------------------------------------

// Escapes % and _ so user text is matched literally inside LIKE '%...%'
const likeText = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

// ---------- Foods and diary ----------

export function searchFoods(text, limit = 20) {
  const q = likeText(String(text ?? "").trim().toLowerCase());
  return query(
    `SELECT id, name, brand, kcal_100g, protein_100g, carbs_100g, fat_100g, serving_g, is_verified, created_by
     FROM foods
     WHERE is_active AND lower(name) LIKE '%' || $1 || '%'
     ORDER BY (lower(name) LIKE $1 || '%') DESC,   -- names that START with the text first
              is_verified DESC, length(name), name
     LIMIT $2`,
    [q, limit]
  );
}

export function getRecentFoods(clientId, limit = 8) {
  return query(
    `SELECT f.id, f.name, f.brand, f.kcal_100g, f.protein_100g, f.carbs_100g, f.fat_100g, f.serving_g, f.is_verified,
            max(fl.created_at) AS last_used
     FROM food_logs fl JOIN foods f ON f.id = fl.food_id
     WHERE fl.client_id = $1 AND f.is_active
     GROUP BY f.id
     ORDER BY last_used DESC
     LIMIT $2`,
    [clientId, limit]
  );
}

// Diary entries of one day: food entries and quick adds (view v_food_log_nutrients)
export function getDiary(clientId, date) {
  return query(
    `SELECT id, meal_type, grams, food_id, is_quick, name, brand,
            round(kcal) AS kcal, round(protein, 1) AS protein,
            round(carbs, 1) AS carbs, round(fat, 1) AS fat
     FROM v_food_log_nutrients
     WHERE client_id = $1 AND log_date = $2
     ORDER BY created_at, id`,
    [clientId, date]
  );
}

// How many entries each meal had on a day (for the "copy from yesterday" buttons)
export async function getMealCounts(clientId, date) {
  const rows = await query(
    "SELECT meal_type, count(*)::int AS n FROM food_logs WHERE client_id = $1 AND log_date = $2 GROUP BY meal_type",
    [clientId, date]
  );
  return Object.fromEntries(rows.map((r) => [r.meal_type, r.n]));
}

export function sumEntries(entries) {
  return entries.reduce(
    (t, e) => ({ kcal: t.kcal + e.kcal, protein: t.protein + e.protein, carbs: t.carbs + e.carbs, fat: t.fat + e.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

// Calories per day for the last `days` days (days without logs are missing)
export function getDailyCalories(clientId, days = 28, until = today()) {
  return query(
    `SELECT log_date AS day, kcal
     FROM v_daily_nutrition
     WHERE client_id = $1 AND log_date > $2::date - $3::int AND log_date <= $2::date
     ORDER BY log_date`,
    [clientId, until, days]
  );
}

export function getGoalHistory(clientId) {
  return query(
    `SELECT g.*, u.full_name AS set_by_name
     FROM nutrition_goals g LEFT JOIN users u ON u.id = g.set_by
     WHERE g.client_id = $1
     ORDER BY g.valid_from DESC`,
    [clientId]
  );
}

// ---------- Body weight and check-ins ----------

export function getWeights(clientId, days = 90) {
  return query(
    `SELECT id, log_date, weight_kg, note
     FROM body_weight_logs
     WHERE client_id = $1 AND log_date > $2::date - $3::int
     ORDER BY log_date`,
    [clientId, today(), days]
  );
}

// Check-in schedule + when the next photos are due
export async function getCheckinStatus(clientId) {
  const row = await queryOne(
    `SELECT cs.every_n_days, cs.start_date, u.full_name AS trainer_name,
            (SELECT max(created_at)::date FROM checkins WHERE client_id = cs.client_id) AS last_photo
     FROM checkin_schedules cs JOIN users u ON u.id = cs.trainer_id
     WHERE cs.client_id = $1`,
    [clientId]
  );
  if (!row) return null;
  const base = row.last_photo && row.last_photo >= row.start_date ? row.last_photo : null;
  const next = base ? addDaysIso(base, row.every_n_days) : row.start_date;
  const t = today();
  return { ...row, next_due: next, state: next < t ? "overdue" : next === t ? "due" : "upcoming" };
}

function addDaysIso(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Check-ins, newest first, each with its photos as a JSON array
export function getCheckins(clientId, limit = 30) {
  return query(
    `SELECT c.id, c.weight_kg, c.note, c.created_at, c.created_at::date AS day,
            COALESCE(json_agg(json_build_object('id', p.id, 'pose', p.pose) ORDER BY p.pose)
                     FILTER (WHERE p.id IS NOT NULL), '[]') AS photos
     FROM checkins c
     LEFT JOIN checkin_photos p ON p.checkin_id = c.id
     WHERE c.client_id = $1
     GROUP BY c.id
     ORDER BY c.created_at DESC
     LIMIT $2`,
    [clientId, limit]
  );
}

// ---------- Personal records ----------

// Best set of every exercise (highest estimated 1RM) with window functions:
//   ROW_NUMBER   -> rank the sets of each exercise, the best one gets 1
//   MAX OVER     -> heaviest weight ever lifted on that exercise
//   FIRST_VALUE  -> e1RM of the first logged set (to show the progress)
export function getPersonalRecords(clientId) {
  return query(
    `SELECT exercise_id, name, muscle_group, e1rm AS best_e1rm, weight_kg AS best_weight, reps AS best_reps,
            scheduled_date AS best_date, heaviest_kg, first_e1rm, sets_logged,
            round((e1rm - first_e1rm) / first_e1rm * 100) AS progress_pct
     FROM (
       SELECT p.*, e.name, e.muscle_group,
              row_number()  OVER (PARTITION BY p.exercise_id ORDER BY p.e1rm DESC, p.scheduled_date) AS rn,
              max(p.weight_kg) OVER (PARTITION BY p.exercise_id) AS heaviest_kg,
              first_value(p.e1rm) OVER (PARTITION BY p.exercise_id ORDER BY p.scheduled_date, p.set_number) AS first_e1rm,
              count(*)      OVER (PARTITION BY p.exercise_id) AS sets_logged
       FROM v_set_performance p
       JOIN exercises e ON e.id = p.exercise_id
       WHERE p.client_id = $1
     ) ranked
     WHERE rn = 1
     ORDER BY sets_logged DESC, name`,
    [clientId]
  );
}

// ---------- Workouts ----------

export function listWorkouts(clientId, { from, to, limit = 60 } = {}) {
  return query(
    `SELECT w.id, w.name, w.scheduled_date, w.status, w.notes, w.trainer_id, u.full_name AS trainer_name,
            (SELECT count(*) FROM workout_exercises we WHERE we.workout_id = w.id) AS exercises,
            (SELECT COALESCE(sum(we.target_sets), 0) FROM workout_exercises we WHERE we.workout_id = w.id) AS sets_target,
            (SELECT count(*) FROM set_logs sl JOIN workout_exercises we ON we.id = sl.workout_exercise_id
              WHERE we.workout_id = w.id) AS sets_logged
     FROM workouts w
     LEFT JOIN users u ON u.id = w.trainer_id
     WHERE w.client_id = $1
       AND ($2::date IS NULL OR w.scheduled_date >= $2)
       AND ($3::date IS NULL OR w.scheduled_date <= $3)
     ORDER BY w.scheduled_date ${from && !to ? "ASC" : "DESC"}, w.id
     LIMIT $4`,
    [clientId, from ?? null, to ?? null, limit]
  );
}

export async function getWorkoutDetail(workoutId) {
  const workout = await queryOne(
    `SELECT w.*, u.full_name AS trainer_name, c.full_name AS client_name
     FROM workouts w
     LEFT JOIN users u ON u.id = w.trainer_id
     JOIN users c ON c.id = w.client_id
     WHERE w.id = $1`,
    [workoutId]
  );
  if (!workout) return null;

  const exercises = await query(
    `SELECT we.*, e.name, e.muscle_group, e.equipment
     FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id
     WHERE we.workout_id = $1
     ORDER BY we.position`,
    [workoutId]
  );
  const sets = await query(
    `SELECT sl.id, sl.workout_exercise_id, sl.set_number, sl.reps, sl.weight_kg
     FROM set_logs sl JOIN workout_exercises we ON we.id = sl.workout_exercise_id
     WHERE we.workout_id = $1
     ORDER BY sl.set_number`,
    [workoutId]
  );
  // The last time the client did each exercise (shown as "Previous")
  const previous = exercises.length
    ? await query(
        `SELECT DISTINCT ON (we.exercise_id)
                we.exercise_id, w.scheduled_date,
                json_agg(json_build_object('set', sl.set_number, 'reps', sl.reps, 'kg', sl.weight_kg)
                         ORDER BY sl.set_number) AS sets
         FROM workout_exercises we
         JOIN workouts w  ON w.id = we.workout_id
         JOIN set_logs sl ON sl.workout_exercise_id = we.id
         WHERE w.client_id = $1 AND w.id <> $2 AND w.scheduled_date <= $3
           AND we.exercise_id = ANY($4::int[])
         GROUP BY we.exercise_id, w.id, w.scheduled_date
         ORDER BY we.exercise_id, w.scheduled_date DESC`,
        [workout.client_id, workoutId, workout.scheduled_date, exercises.map((e) => e.exercise_id)]
      )
    : [];
  const prevByExercise = Object.fromEntries(previous.map((p) => [p.exercise_id, p]));

  return {
    workout,
    exercises: exercises.map((e) => ({
      ...e,
      sets: sets.filter((s) => s.workout_exercise_id === e.id),
      previous: prevByExercise[e.exercise_id] ?? null,
    })),
  };
}

export function listExercises() {
  return query(
    `SELECT id, name, muscle_group, equipment, created_by, is_active
     FROM exercises WHERE is_active ORDER BY muscle_group, name`
  );
}

// ---------- Trainers (marketplace) ----------

// Which specialties match a client's goal (used by the "For you" ranking)
export const GOAL_SPECIALTIES = {
  lose_fat: ["Fat loss", "Nutrition coaching"],
  build_muscle: ["Muscle gain", "Bodybuilding", "Strength"],
  performance: ["Sports performance", "Endurance", "Running", "Strength"],
  maintain: ["Functional training", "Mobility", "Beginners"],
};

const SORTS = {
  recommended: "score DESC, tp.rating_avg DESC",
  rating: "tp.rating_avg DESC, tp.rating_count DESC",
  price_asc: "tp.price_monthly ASC",
  price_desc: "tp.price_monthly DESC",
  distance: "distance ASC NULLS LAST, tp.rating_avg DESC",
  experience: "tp.years_experience DESC",
};

// Trainer search with filters. Distance is computed from the origin city with
// the Haversine function distance_km() defined in schema.sql.
export async function searchTrainers(f = {}) {
  const origin = f.cityId ? await queryOne("SELECT lat, lng FROM cities WHERE id = $1", [f.cityId]) : null;
  const params = [
    f.q ? likeText(f.q.trim()) : null, // $1
    f.specialtyId ?? null, // $2
    f.minRating ?? null, // $3
    f.maxPrice ?? null, // $4
    f.mode ?? null, // $5
    origin?.lat ?? null, // $6
    origin?.lng ?? null, // $7
    f.maxKm ?? null, // $8
    GOAL_SPECIALTIES[f.goal] ?? [], // $9
    f.limit ?? 50, // $10
  ];

  return query(
    `SELECT * FROM (
       SELECT tp.user_id AS id, u.full_name, tp.headline, tp.price_monthly, tp.rating_avg, tp.rating_count,
              tp.years_experience, tp.offers_online, tp.offers_in_person, c.name AS city,
              CASE WHEN $6::numeric IS NULL THEN NULL ELSE distance_km($6, $7, c.lat, c.lng) END AS distance,
              ARRAY(SELECT s.name FROM trainer_specialties ts JOIN specialties s ON s.id = ts.specialty_id
                    WHERE ts.trainer_id = tp.user_id ORDER BY s.name) AS specialties,
              (SELECT count(*) FROM subscriptions sb
                WHERE sb.trainer_id = tp.user_id AND sb.status = 'active') AS active_clients,
              (SELECT t.id FROM transformations t WHERE t.trainer_id = tp.user_id AND t.hidden_at IS NULL
                ORDER BY t.created_at DESC LIMIT 1) AS transformation_id,
              -- "For you" score: Bayesian average rating (a new trainer is treated as 4.0 with 3 votes)
              -- + 1 if a specialty matches the client goal + a bonus for being close / online
              round(
                (tp.rating_avg * tp.rating_count + 4.0 * 3) / (tp.rating_count + 3)
                + CASE WHEN EXISTS (SELECT 1 FROM trainer_specialties ts JOIN specialties s ON s.id = ts.specialty_id
                                    WHERE ts.trainer_id = tp.user_id AND s.name = ANY($9::text[])) THEN 1 ELSE 0 END
                + CASE WHEN $6::numeric IS NOT NULL AND tp.offers_in_person
                            AND distance_km($6, $7, c.lat, c.lng) <= 30 THEN 0.75
                       WHEN tp.offers_online THEN 0.25 ELSE 0 END
              , 2) AS score
       FROM trainer_profiles tp
       JOIN users u  ON u.id = tp.user_id AND u.is_active
       JOIN cities c ON c.id = tp.city_id
       WHERE tp.accepting_clients
         AND ($1::text IS NULL OR u.full_name ILIKE '%' || $1 || '%' OR tp.headline ILIKE '%' || $1 || '%')
         AND ($2::int IS NULL OR EXISTS (SELECT 1 FROM trainer_specialties ts
                                         WHERE ts.trainer_id = tp.user_id AND ts.specialty_id = $2))
         AND ($3::numeric IS NULL OR tp.rating_avg >= $3)
         AND ($4::numeric IS NULL OR tp.price_monthly <= $4)
         AND ($5::text IS NULL OR ($5 = 'online' AND tp.offers_online) OR ($5 = 'in_person' AND tp.offers_in_person))
     ) tp
     WHERE ($8::numeric IS NULL OR $6::numeric IS NULL OR tp.distance <= $8)
     ORDER BY ${SORTS[f.sort] ?? SORTS.recommended}
     LIMIT $10`,
    params
  );
}

// includeHidden: the trainer sees on his own page what the moderator hid
export async function getTrainerProfile(trainerId, { includeHidden = false } = {}) {
  const trainer = await queryOne(
    `SELECT tp.*, u.full_name, u.email, u.is_active, c.name AS city, c.county,
            ARRAY(SELECT s.name FROM trainer_specialties ts JOIN specialties s ON s.id = ts.specialty_id
                  WHERE ts.trainer_id = tp.user_id ORDER BY s.name) AS specialties,
            (SELECT count(*) FROM subscriptions sb WHERE sb.trainer_id = tp.user_id AND sb.status = 'active') AS active_clients
     FROM trainer_profiles tp
     JOIN users u ON u.id = tp.user_id
     JOIN cities c ON c.id = tp.city_id
     WHERE tp.user_id = $1`,
    [trainerId]
  );
  if (!trainer) return null;
  const reviews = await query(
    `SELECT r.id, r.rating, r.comment, r.created_at, r.client_id, u.full_name AS client_name
     FROM reviews r JOIN users u ON u.id = r.client_id
     WHERE r.trainer_id = $1 AND r.hidden_at IS NULL
     ORDER BY r.created_at DESC`,
    [trainerId]
  );
  const transformations = await query(
    "SELECT * FROM transformations WHERE trainer_id = $1 AND ($2 OR hidden_at IS NULL) ORDER BY created_at DESC",
    [trainerId, includeHidden]
  );
  return { trainer, reviews, transformations };
}

// ---------- Trainer dashboard ----------

// One row per active client, with the key statistics (LATERAL subqueries).
export function getTrainerClients(trainerId, onDate = today()) {
  return query(
    `SELECT u.id, u.full_name, u.email, cp.goal, cp.sex, s.started_at, s.price_monthly,
            lw.weight_kg AS last_weight, lw.log_date AS last_weigh_in,
            lw.weight_kg - fw.weight_kg AS weight_change_30d,
            nut.avg_kcal AS avg_kcal_7d, nut.days_logged AS days_logged_7d,
            g.kcal AS goal_kcal,
            wk.done AS workouts_done_14d, wk.total AS workouts_total_14d,
            cs.every_n_days, msg.unread AS unread_messages,
            CASE WHEN cs.id IS NULL THEN NULL
                 WHEN ph.last_photo >= cs.start_date THEN ph.last_photo + cs.every_n_days
                 ELSE cs.start_date END AS next_checkin
     FROM subscriptions s
     JOIN users u            ON u.id = s.client_id
     JOIN client_profiles cp ON cp.user_id = s.client_id
     LEFT JOIN LATERAL (SELECT weight_kg, log_date FROM body_weight_logs
                        WHERE client_id = s.client_id ORDER BY log_date DESC LIMIT 1) lw ON TRUE
     LEFT JOIN LATERAL (SELECT weight_kg FROM body_weight_logs
                        WHERE client_id = s.client_id AND log_date >= $2::date - 30
                        ORDER BY log_date LIMIT 1) fw ON TRUE
     LEFT JOIN LATERAL (SELECT round(avg(day_kcal)) AS avg_kcal, count(*) AS days_logged
                        FROM (SELECT sum(kcal) AS day_kcal
                              FROM v_food_log_nutrients
                              WHERE client_id = s.client_id
                                AND log_date BETWEEN $2::date - 7 AND $2::date - 1
                              GROUP BY log_date) d) nut ON TRUE
     LEFT JOIN LATERAL (SELECT kcal FROM nutrition_goals
                        WHERE client_id = s.client_id AND valid_from <= $2
                        ORDER BY valid_from DESC LIMIT 1) g ON TRUE
     LEFT JOIN LATERAL (SELECT count(*) FILTER (WHERE status = 'done') AS done, count(*) AS total
                        FROM workouts WHERE client_id = s.client_id
                          AND scheduled_date BETWEEN $2::date - 14 AND $2::date - 1) wk ON TRUE
     LEFT JOIN checkin_schedules cs ON cs.client_id = s.client_id
     LEFT JOIN conversations cv ON cv.client_id = s.client_id AND cv.trainer_id = s.trainer_id
     LEFT JOIN LATERAL (SELECT count(*) AS unread FROM messages m
                        WHERE m.conversation_id = cv.id AND m.sender_id <> $1
                          AND m.created_at > cv.trainer_last_read_at) msg ON TRUE
     LEFT JOIN LATERAL (SELECT max(created_at)::date AS last_photo FROM checkins
                        WHERE client_id = s.client_id) ph ON TRUE
     WHERE s.trainer_id = $1 AND s.status = 'active'
     ORDER BY u.full_name`,
    [trainerId, onDate]
  );
}

// ---------- Trainer earnings ----------

// Net earnings per month (newest first) and the current month's row. Used by the Earnings page and the
// trainer dashboard, so both show the same "this month" number. The current month is computed by the
// database, in the same time zone as the monthly grouping (the session time zone: see lib/db.js).
export async function getTrainerEarnings(trainerId) {
  const [months, now] = await Promise.all([
    query(
      `SELECT to_char(date_trunc('month', p.paid_at), 'YYYY-MM') AS month,
              count(*) AS payments, sum(p.amount) AS gross,
              sum(p.platform_fee_amount) AS fees, sum(p.trainer_amount) AS net
       FROM payments p JOIN subscriptions s ON s.id = p.subscription_id
       WHERE s.trainer_id = $1
       GROUP BY 1 ORDER BY 1 DESC`,
      [trainerId]
    ),
    queryOne(`SELECT to_char(now(), 'YYYY-MM') AS month`),
  ]);
  // null when there is no payment yet this month (months[0] would be an older month)
  const current = months.find((m) => m.month === now.month) ?? null;
  return { months, nowMonth: now.month, current };
}

export function getCities() {
  return query("SELECT id, name, county FROM cities ORDER BY name");
}

export function getSpecialties() {
  return query("SELECT id, name FROM specialties ORDER BY name");
}
