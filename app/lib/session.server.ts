import { createCookieSessionStorage } from "react-router";

// Secrets are read only in .server files (CODING_STANDARDS: "Keep secrets on
// the server"). Production refuses to start without a real one.
function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is not set.");
  }
  return "dev-only-session-secret";
}

const sessionStorage = createCookieSessionStorage({
  cookie: {
    name: "app_session",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    secrets: [sessionSecret()],
  },
});

async function getSession(request: Request) {
  return sessionStorage.getSession(request.headers.get("Cookie"));
}

export async function getSessionUserId(
  request: Request
): Promise<number | null> {
  const userId = (await getSession(request)).get("userId");
  return typeof userId === "number" ? userId : null;
}

export async function commitUserId(request: Request, userId: number) {
  const session = await getSession(request);
  session.set("userId", userId);
  return sessionStorage.commitSession(session);
}

export async function destroySession(request: Request) {
  return sessionStorage.destroySession(await getSession(request));
}
