// ---------------------------------------------------------------------
// Configuration of the generic admin CRUD (/admin/data/<table>).
// Every table of the database is listed here, so the admin can Create,
// Read, Update and Delete rows of every entity.
//
// Table and column names used in SQL come ONLY from this file (never from
// the request), so they are safe to put in the query text. Values are
// always sent as $1, $2 ... parameters.
//
// Column types: text, textarea, int, num, bool, date, datetime, select, fk, password
//   ro: true          -> read-only (shown, never written)
//   createOnly: true  -> can be set when creating, not when editing
//   ref               -> for fk columns: which option list to use (REFS below)
// ---------------------------------------------------------------------

export const REFS = {
  roles: "SELECT id AS value, name AS label FROM roles ORDER BY name",
  users: "SELECT id AS value, full_name || ' <' || email || '>' AS label FROM users ORDER BY full_name LIMIT 2000",
  clients: `SELECT u.id AS value, u.full_name || ' <' || u.email || '>' AS label
            FROM client_profiles c JOIN users u ON u.id = c.user_id ORDER BY u.full_name LIMIT 2000`,
  trainers: `SELECT u.id AS value, u.full_name AS label
             FROM trainer_profiles t JOIN users u ON u.id = t.user_id ORDER BY u.full_name LIMIT 2000`,
  cities: "SELECT id AS value, name AS label FROM cities ORDER BY name",
  specialties: "SELECT id AS value, name AS label FROM specialties ORDER BY name",
  exercises: "SELECT id AS value, name AS label FROM exercises ORDER BY name",
  foods: "SELECT id AS value, name || COALESCE(' · ' || brand, '') AS label FROM foods ORDER BY name LIMIT 2000",
};

const GOAL_OPTIONS = ["lose_fat", "build_muscle", "maintain", "performance"];
const MUSCLES = ["chest", "back", "legs", "glutes", "shoulders", "arms", "core", "cardio"];

export const TABLES = {
  users: {
    group: "Users", pk: ["id"], search: ["email", "full_name"],
    note: "Creating a client or trainer here also creates an empty profile. Deactivate users instead of deleting them when they have data.",
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "email", type: "text", required: true },
      { name: "full_name", type: "text", required: true },
      { name: "role_id", type: "fk", ref: "roles", required: true },
      { name: "is_active", type: "bool" },
      { name: "password", type: "password", virtual: true },
      { name: "created_at", type: "datetime", ro: true },
      { name: "last_login_at", type: "datetime", ro: true },
    ],
  },
  roles: {
    group: "Users", pk: ["id"],
    columns: [{ name: "id", type: "int", ro: true }, { name: "name", type: "text", required: true }],
  },
  sessions: {
    group: "Users", pk: ["id"], noCreate: true,
    note: "Deleting a session logs that user out on that device.",
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "user_id", type: "fk", ref: "users", ro: true },
      { name: "created_at", type: "datetime", ro: true },
      { name: "expires_at", type: "datetime", required: true },
    ],
  },
  client_profiles: {
    group: "Users", pk: ["user_id"],
    columns: [
      { name: "user_id", type: "fk", ref: "users", required: true, createOnly: true },
      { name: "city_id", type: "fk", ref: "cities" },
      { name: "birth_date", type: "date" },
      { name: "sex", type: "select", options: ["F", "M"] },
      { name: "height_cm", type: "int" },
      { name: "goal", type: "select", options: GOAL_OPTIONS, required: true },
    ],
  },
  trainer_profiles: {
    group: "Marketplace", pk: ["user_id"], search: ["headline"],
    columns: [
      { name: "user_id", type: "fk", ref: "users", required: true, createOnly: true },
      { name: "headline", type: "text", required: true },
      { name: "bio", type: "textarea" },
      { name: "city_id", type: "fk", ref: "cities", required: true },
      { name: "price_monthly", type: "num", required: true },
      { name: "years_experience", type: "int" },
      { name: "offers_online", type: "bool" },
      { name: "offers_in_person", type: "bool" },
      { name: "accepting_clients", type: "bool" },
      { name: "rating_avg", type: "num", ro: true },
      { name: "rating_count", type: "int", ro: true },
    ],
  },
  cities: {
    group: "Marketplace", pk: ["id"], search: ["name", "county"],
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "name", type: "text", required: true },
      { name: "county", type: "text", required: true },
      { name: "lat", type: "num", required: true },
      { name: "lng", type: "num", required: true },
    ],
  },
  specialties: {
    group: "Marketplace", pk: ["id"],
    columns: [{ name: "id", type: "int", ro: true }, { name: "name", type: "text", required: true }],
  },
  trainer_specialties: {
    group: "Marketplace", pk: ["trainer_id", "specialty_id"],
    columns: [
      { name: "trainer_id", type: "fk", ref: "trainers", required: true },
      { name: "specialty_id", type: "fk", ref: "specialties", required: true },
    ],
  },
  reviews: {
    group: "Marketplace", pk: ["id"], search: ["comment"],
    note: "A trigger only accepts reviews from clients who had a subscription with the trainer, and recomputes the trainer rating.",
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "client_id", type: "fk", ref: "clients", required: true },
      { name: "trainer_id", type: "fk", ref: "trainers", required: true },
      { name: "rating", type: "int", required: true },
      { name: "comment", type: "textarea" },
      { name: "created_at", type: "datetime", ro: true },
      { name: "hidden_at", type: "datetime" },
    ],
  },
  transformations: {
    group: "Marketplace", pk: ["id"], search: ["title"],
    note: "Photo paths: uploads/<file> or fixtures/<file>. Trainers upload photos from their profile page.",
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "trainer_id", type: "fk", ref: "trainers", required: true },
      { name: "title", type: "text", required: true },
      { name: "description", type: "textarea" },
      { name: "duration_weeks", type: "int" },
      { name: "before_photo_path", type: "text", required: true },
      { name: "after_photo_path", type: "text", required: true },
      { name: "created_at", type: "datetime", ro: true },
      { name: "hidden_at", type: "datetime" },
    ],
  },
  platform_settings: {
    group: "Billing", pk: ["id"], noCreate: true, noDelete: true,
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "commission_pct", type: "num", required: true },
      { name: "tools_only_price", type: "num", required: true },
      { name: "currency", type: "text", required: true },
      { name: "updated_at", type: "datetime", ro: true },
    ],
  },
  subscriptions: {
    group: "Billing", pk: ["id"],
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "client_id", type: "fk", ref: "clients", required: true },
      { name: "trainer_id", type: "fk", ref: "trainers" },
      { name: "type", type: "select", options: ["WITH_TRAINER", "TOOLS_ONLY"], required: true },
      { name: "status", type: "select", options: ["active", "cancelled", "expired"], required: true },
      { name: "price_monthly", type: "num", required: true },
      { name: "started_at", type: "date", required: true },
      { name: "current_period_end", type: "date", required: true },
      { name: "cancelled_at", type: "datetime" },
    ],
  },
  payments: {
    group: "Billing", pk: ["id"],
    note: "On insert, the trigger fills the commission (leave the percentage empty to use the current setting).",
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "subscription_id", type: "int", required: true, createOnly: true },
      { name: "amount", type: "num", required: true, createOnly: true },
      { name: "platform_fee_pct", type: "num", createOnly: true },
      { name: "platform_fee_amount", type: "num", ro: true },
      { name: "trainer_amount", type: "num", ro: true },
      { name: "period_start", type: "date", required: true },
      { name: "period_end", type: "date", required: true },
      { name: "paid_at", type: "datetime" },
    ],
  },
  exercises: {
    group: "Workouts", pk: ["id"], search: ["name", "equipment"],
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "name", type: "text", required: true },
      { name: "muscle_group", type: "select", options: MUSCLES, required: true },
      { name: "equipment", type: "text", required: true },
      { name: "created_by", type: "fk", ref: "users" },
      { name: "is_active", type: "bool" },
    ],
  },
  workouts: {
    group: "Workouts", pk: ["id"], search: ["name"],
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "client_id", type: "fk", ref: "clients", required: true },
      { name: "trainer_id", type: "fk", ref: "trainers" },
      { name: "name", type: "text", required: true },
      { name: "scheduled_date", type: "date", required: true },
      { name: "notes", type: "textarea" },
      { name: "status", type: "select", options: ["planned", "done", "skipped"], required: true },
      { name: "completed_at", type: "datetime" },
    ],
  },
  workout_exercises: {
    group: "Workouts", pk: ["id"],
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "workout_id", type: "int", required: true },
      { name: "exercise_id", type: "fk", ref: "exercises", required: true },
      { name: "position", type: "int", required: true },
      { name: "target_sets", type: "int", required: true },
      { name: "target_reps", type: "int", required: true },
      { name: "target_weight_kg", type: "num" },
      { name: "rest_seconds", type: "int" },
      { name: "notes", type: "text" },
    ],
  },
  set_logs: {
    group: "Workouts", pk: ["id"],
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "workout_exercise_id", type: "int", required: true },
      { name: "set_number", type: "int", required: true },
      { name: "reps", type: "int", required: true },
      { name: "weight_kg", type: "num", required: true },
      { name: "logged_at", type: "datetime", ro: true },
    ],
  },
  foods: {
    group: "Nutrition", pk: ["id"], search: ["name", "brand"],
    note: "Foods used in diaries cannot be deleted: set is_active = false to hide them.",
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "name", type: "text", required: true },
      { name: "brand", type: "text" },
      { name: "kcal_100g", type: "num", required: true },
      { name: "protein_100g", type: "num", required: true },
      { name: "carbs_100g", type: "num", required: true },
      { name: "fat_100g", type: "num", required: true },
      { name: "serving_g", type: "num", required: true },
      { name: "is_verified", type: "bool" },
      { name: "is_active", type: "bool" },
      { name: "created_by", type: "fk", ref: "users" },
      { name: "created_at", type: "datetime", ro: true },
    ],
  },
  food_logs: {
    group: "Nutrition", pk: ["id"],
    note: "Either food + grams, or a quick add (quick_kcal and optional name / macros) - a CHECK constraint enforces it.",
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "client_id", type: "fk", ref: "clients", required: true },
      { name: "food_id", type: "fk", ref: "foods" },
      { name: "grams", type: "num" },
      { name: "quick_name", type: "text" },
      { name: "quick_kcal", type: "num" },
      { name: "quick_protein", type: "num" },
      { name: "quick_carbs", type: "num" },
      { name: "quick_fat", type: "num" },
      { name: "meal_type", type: "select", options: ["breakfast", "lunch", "dinner", "snack"], required: true },
      { name: "log_date", type: "date", required: true },
      { name: "created_at", type: "datetime", ro: true },
    ],
  },
  nutrition_goals: {
    group: "Nutrition", pk: ["id"],
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "client_id", type: "fk", ref: "clients", required: true },
      { name: "set_by", type: "fk", ref: "users" },
      { name: "kcal", type: "int", required: true },
      { name: "protein_g", type: "int", required: true },
      { name: "carbs_g", type: "int", required: true },
      { name: "fat_g", type: "int", required: true },
      { name: "valid_from", type: "date", required: true },
    ],
  },
  body_weight_logs: {
    group: "Progress", pk: ["id"],
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "client_id", type: "fk", ref: "clients", required: true },
      { name: "weight_kg", type: "num", required: true },
      { name: "log_date", type: "date", required: true },
      { name: "note", type: "text" },
    ],
  },
  checkin_schedules: {
    group: "Progress", pk: ["id"],
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "client_id", type: "fk", ref: "clients", required: true },
      { name: "trainer_id", type: "fk", ref: "trainers", required: true },
      { name: "every_n_days", type: "int", required: true },
      { name: "start_date", type: "date", required: true },
    ],
  },
  checkins: {
    group: "Progress", pk: ["id"], search: ["note"],
    note: "A new check-in is posted automatically in the chat with the client's trainer (trigger checkins_to_chat).",
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "client_id", type: "fk", ref: "clients", required: true },
      { name: "weight_kg", type: "num" },
      { name: "note", type: "text" },
      { name: "created_at", type: "datetime" },
    ],
  },
  checkin_photos: {
    group: "Progress", pk: ["id"],
    note: "Clients upload photos from the Progress page; here you can fix metadata or delete photos.",
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "checkin_id", type: "int", required: true },
      { name: "file_path", type: "text", required: true },
      { name: "pose", type: "select", options: ["front", "side", "back"], required: true },
    ],
  },
  conversations: {
    group: "Chat", pk: ["id"],
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "client_id", type: "fk", ref: "clients", required: true },
      { name: "trainer_id", type: "fk", ref: "trainers", required: true },
      { name: "created_at", type: "datetime", ro: true },
      { name: "client_last_read_at", type: "datetime" },
      { name: "trainer_last_read_at", type: "datetime" },
    ],
  },
  messages: {
    group: "Chat", pk: ["id"], search: ["body"],
    note: "A trigger only accepts messages from the client or the trainer of the conversation.",
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "conversation_id", type: "int", required: true },
      { name: "sender_id", type: "fk", ref: "users", required: true },
      { name: "body", type: "textarea" },
      { name: "checkin_id", type: "int" },
      { name: "created_at", type: "datetime" },
      { name: "hidden_at", type: "datetime" },
    ],
  },
  user_reports: {
    group: "Moderation", pk: ["id"], search: ["details", "admin_note"],
    note: "Exactly one target (account, review, transformation or message) - CHECK reports_exactly_one_target. Use the Moderation page for the normal workflow.",
    columns: [
      { name: "id", type: "int", ro: true },
      { name: "reporter_id", type: "fk", ref: "users", required: true },
      { name: "reported_user_id", type: "fk", ref: "users" },
      { name: "review_id", type: "int" },
      { name: "transformation_id", type: "int" },
      { name: "message_id", type: "int" },
      { name: "reason", type: "select", options: ["spam", "inappropriate", "harassment", "fake", "other"], required: true },
      { name: "details", type: "textarea" },
      { name: "status", type: "select", options: ["open", "in_review", "resolved", "dismissed"], required: true },
      { name: "resolution", type: "select", options: ["content_hidden", "account_deactivated", "no_action"] },
      { name: "admin_note", type: "textarea" },
      { name: "handled_by", type: "fk", ref: "users" },
      { name: "handled_at", type: "datetime" },
      { name: "created_at", type: "datetime", ro: true },
    ],
  },
};

export const GROUPS = ["Users", "Marketplace", "Billing", "Workouts", "Nutrition", "Progress", "Chat", "Moderation"];
