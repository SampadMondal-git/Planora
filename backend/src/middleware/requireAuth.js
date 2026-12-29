import jwt from "jsonwebtoken";

export function requireAuth(req, res, next) {
  const token = req.cookies?.planora_session;
  if (!token) {
    return res.status(401).json({ error: "Please sign in to continue." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (typeof payload !== "object" || !payload.sub) {
      return res.status(401).json({ error: "Your session is invalid." });
    }

    req.userId = payload.sub;
    return next();
  } catch (error) {
    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.TokenExpiredError
    ) {
      return res.status(401).json({ error: "Your session has expired." });
    }
    return next(error);
  }
}
