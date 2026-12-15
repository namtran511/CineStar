import { demoAccountsEnabled } from "@/lib/server/seed-accounts";
import { getCatalog } from "@/lib/server/catalog";
import { getUser } from "@/lib/server/auth";
import { getEnv } from "@/lib/server/db";
import { api } from "@/lib/server/http";
import { publicCinemaLocation } from "@/lib/cinema-location";
import { getMembership } from "@/lib/server/membership";
import { publicPaymentConfiguration } from "@/lib/server/sepay";
export const GET = api(async (request) => { const user = await getUser(request); const catalog = await getCatalog(user?.role==="admin"); return Response.json({ ...catalog, user, membership: await getMembership(user), payment: publicPaymentConfiguration(getEnv()), demoAccountsEnabled: demoAccountsEnabled(getEnv()), aiConfigured: Boolean(getEnv().GEMINI_API_KEY), cinema: publicCinemaLocation(getEnv()) }); });
