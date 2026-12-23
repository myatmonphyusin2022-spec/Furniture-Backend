import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { errorCode } from "../config/errorCode";
import { getUserById, updateUser } from "../services/authService";
import { createError } from "../utils/error";

interface CustomRequest extends Request {
  userId?: number;
}

const setAuthCookies = (
  res: Response,
  accessToken: string,
  refreshToken: string,
) => {
  const isProd = process.env.NODE_ENV === "production";

  res
    .cookie("accessToken", accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      maxAge: 15 * 60 * 1000, // 15 minutes
      path: "/",
    })
    .cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      path: "/",
    });
};

export const auth = async (
  req: CustomRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const accessToken = req.cookies?.accessToken ?? null;
    const refreshToken = req.cookies?.refreshToken ?? null;

    if (!refreshToken) {
      return next(
        createError(
          "You are not an authenticated user.",
          401,
          errorCode.unauthenticated,
        ),
      );
    }

    const generateNewTokens = async () => {
      let decoded: { id: number; phone: string };
      try {
        decoded = jwt.verify(
          refreshToken,
          process.env.REFRESH_TOKEN_SECRET!,
        ) as { id: number; phone: string };
      } catch {
        return next(
          createError(
            "You are not an authenticated user.",
            401,
            errorCode.unauthenticated,
          ),
        );
      }

      if (!decoded?.id || isNaN(decoded.id)) {
        return next(
          createError(
            "You are not an authenticated user.",
            401,
            errorCode.unauthenticated,
          ),
        );
      }

      const user = await getUserById(decoded.id);
      if (!user) {
        return next(
          createError(
            "This account has not registered!.",
            401,
            errorCode.unauthenticated,
          ),
        );
      }

      if (user.phone !== decoded.phone || user.randToken !== refreshToken) {
        return next(
          createError(
            "You are not an authenticated user.",
            401,
            errorCode.unauthenticated,
          ),
        );
      }

      const newAccessToken = jwt.sign(
        { id: user.id },
        process.env.ACCESS_TOKEN_SECRET!,
        { expiresIn: 60 * 15 },
      );

      const newRefreshToken = jwt.sign(
        { id: user.id, phone: user.phone },
        process.env.REFRESH_TOKEN_SECRET!,
        { expiresIn: "30d" },
      );

      await updateUser(user.id, { randToken: newRefreshToken });
      setAuthCookies(res, newAccessToken, newRefreshToken);

      req.userId = user.id;
      return next();
    };

    if (!accessToken) {
      await generateNewTokens();
      return;
    }

    try {
      const decoded = jwt.verify(
        accessToken,
        process.env.ACCESS_TOKEN_SECRET!,
      ) as { id: number };

      if (!decoded?.id || isNaN(decoded.id)) {
        return next(
          createError(
            "You are not an authenticated user.",
            401,
            errorCode.unauthenticated,
          ),
        );
      }

      req.userId = decoded.id;
      return next();
    } catch (error: any) {
      if (error?.name === "TokenExpiredError") {
        await generateNewTokens();
        return;
      }

      return next(
        createError("Access Token is invalid.", 400, errorCode.attack),
      );
    }
  } catch (error) {
    return next(error);
  }
};

export const optionalAuth = (
  req: CustomRequest,
  _res: Response,
  next: NextFunction,
) => {
  const accessToken = req.cookies?.accessToken;
  if (!accessToken) {
    return next();
  }

  try {
    const decoded = jwt.verify(
      accessToken,
      process.env.ACCESS_TOKEN_SECRET!,
    ) as { id?: number };
    if (decoded?.id && !isNaN(decoded.id)) {
      req.userId = decoded.id;
    }
  } catch {
    // Guest access ကို မပိတ်ဘဲ ဆက်သွားစေမည်
  }

  return next();
};
