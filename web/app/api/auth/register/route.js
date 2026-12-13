import { transaction } from "@/lib/db";
import { route, json, readJson } from "@/lib/http";
import { hashPassword, createSession, HOME_BY_ROLE } from "@/lib/auth";
import { email as vEmail, str, num, int, oneOf, bool, date } from "@/lib/validate";

// Public registration for clients and trainers (admins cannot be created here).
export const POST = route(async (request) => {
  const b = await readJson(request);
  const role = oneOf(b.role, "Account type", ["client", "trainer"]);
  const fullName = str(b.full_name, "Full name", { max: 100 });
  const email = vEmail(b.email);
  const password = str(b.password, "Password", { min: 8, max: 200 });
  const passwordHash = await hashPassword(password);

  const userId = await transaction(async (db) => {
    const { rows } = await db.query(
      `INSERT INTO users (email, password_hash, full_name, role_id)
       VALUES ($1, $2, $3, (SELECT id FROM roles WHERE name = $4))
       RETURNING id`,
      [email, passwordHash, fullName, role]
    );
    const id = rows[0].id;

    if (role === "trainer") {
      const online = bool(b.offers_online);
      const inPerson = bool(b.offers_in_person);
      await db.query(
        `INSERT INTO trainer_profiles (user_id, headline, bio, city_id, price_monthly, years_experience,
                                       offers_online, offers_in_person)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          id,
          str(b.headline, "Headline", { max: 120 }),
          str(b.bio, "Bio", { required: false, max: 2000 }),
          int(b.city_id, "City"),
          num(b.price_monthly, "Monthly price", { min: 1, max: 100000 }),
          int(b.years_experience || 0, "Years of experience", { min: 0, max: 60 }),
          online || !inPerson, // at least one of the two (also a CHECK in the database)
          inPerson,
        ]
      );
    } else {
      await db.query(
        `INSERT INTO client_profiles (user_id, city_id, goal, sex, height_cm, birth_date)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          id,
          int(b.city_id, "City", { required: false }),
          oneOf(b.goal || "maintain", "Goal", ["lose_fat", "build_muscle", "maintain", "performance"]),
          oneOf(b.sex, "Sex", ["F", "M"], { required: false }),
          int(b.height_cm, "Height", { required: false, min: 100, max: 250 }),
          date(b.birth_date, "Birth date", { required: false }),
        ]
      );
    }
    return id;
  });

  await createSession(userId);
  return json({ home: HOME_BY_ROLE[role] }, 201);
});
