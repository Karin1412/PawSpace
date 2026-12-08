import { SignJWT, jwtVerify } from "jose";

export const generateTokenAndSetCookie = async (
  userId,
  res,
  realm = "user",
) => {
  const token = await new SignJWT({ userId: String(userId), realm })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15d")
    .sign(new TextEncoder().encode(process.env.JWT_SECRET));

  res.cookie("jwt", token, {
    maxAge: 15 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV !== "development",
  });
};
