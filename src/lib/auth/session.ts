import { cookies } from "next/headers";
import { getIronSession, type IronSession, type SessionOptions } from "iron-session";
import type { StoreCode, UserRole } from "@/types/app";

export type SessionData = {
  userId: string;
  firstName: string;
  lastName: string;
  store: StoreCode;
  role: UserRole;
};

export const sessionOptions: SessionOptions = {
  cookieName: "uag_session",
  password: process.env.SESSION_SECRET!,
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  },
};

export async function getSession(): Promise<IronSession<SessionData>> {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, sessionOptions);
}
