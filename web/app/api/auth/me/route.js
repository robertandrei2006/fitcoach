import { route, json } from "@/lib/http";
import { getUser } from "@/lib/auth";

export const GET = route(async () => json({ user: await getUser() }));
