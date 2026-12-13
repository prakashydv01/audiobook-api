import { SignJWT, jwtVerify } from "jose";
import { env } from "./env";
import { ApiError } from "./http";
import { User } from "@/models/User";

const secret = () => new TextEncoder().encode(env("JWT_SECRET"));

export function createToken(userId: string) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
}

export async function requireUser(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new ApiError(401, "Login required");
  const key = secret();
  const userId = await jwtVerify(token, key, { algorithms: ["HS256"] })
    .then((result) => result.payload.sub)
    .catch(() => undefined);
  const user = userId ? await User.findById(userId) : null;
  if (!user) throw new ApiError(401, "Session expired, please log in again");
  return user;
}

export async function requireAdmin(req: Request) {
  const user = await requireUser(req);
  if (user.role !== "admin") throw new ApiError(403, "Admins only");
  return user;
}

export const publicUser = (u: { _id: unknown; name: string; email: string; role: string }) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  role: u.role,
});
