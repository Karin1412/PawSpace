import User from "../models/user.model.js";
import { SignJWT, jwtVerify } from "jose";

export const protectRoute = async (req, res, next) => {
  try {
    const token = req.cookies.jwt;
    if (!token) {
      return res.status(401).json({ error: "Unauthorized: No Token Provided" });
    }

    const decoded = (
      await jwtVerify(token, new TextEncoder().encode(process.env.JWT_SECRET), {
        algorithms: ["HS256"],
      })
    ).payload;

    if (!decoded) {
      return res.status(401).json({ error: "Unauthorized: Invalid Token" });
    }

    if (decoded.realm === "admin")
      return res.status(403).json({ error: "Forbidden" });
    const user = await User.findById(decoded.userId).select("-password");

    if (user?.locked)
      return res
        .status(403)
        .json({
          code: "ACCOUNT_LOCKED",
          error: "Tài khoản của bạn hiện đang bị khóa.",
        });
    if (!user || user.role !== "user") {
      return res.status(404).json({ error: "User not found" });
    }

    req.user = user;
    next();
  } catch (err) {
    console.log("Error in protectRoute middleware", err.message);
    return res.status(401).json({ error: "Invalid or expired session" });
  }
};
