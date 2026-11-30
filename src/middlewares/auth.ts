import { Request, Response, NextFunction, CookieOptions } from "express";
import jwt from "jsonwebtoken";
import { errorCode } from "../config/errorCode";
import { getUserById, updateUser } from "../services/authService";
import { createError } from "../utils/error";

interface CustomRequest extends Request {
  userId?: number;
}

function getCookieOptions(maxAge: number): CookieOptions {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge,
    path: "/",
  };
}

export const auth = async (
  req: CustomRequest,
  res: Response,
  next: NextFunction,
) => {
  const accessToken: string | undefined = req.cookies?.accessToken;
  const refreshToken: string | undefined = req.cookies?.refreshToken;

  if (!refreshToken) {
    return next(
      createError(
        "You are not an authenticated user.",
        401,
        errorCode.unauthenticated,
      ),
    );
  }

  const refreshSession = async (): Promise<void> => {
    let decoded: { id: number; phone: string };
    try {
      decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET!) as {
        id: number;
        phone: string;
      };
    } catch {
      return next(
        createError(
          "You are not an authenticated user.",
          401,
          errorCode.unauthenticated,
        ),
      );
    }

    if (!decoded?.id || isNaN(Number(decoded.id))) {
      return next(
        createError(
          "You are not an authenticated user.",
          401,
          errorCode.unauthenticated,
        ),
      );
    }

    const user = await getUserById(Number(decoded.id));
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

    res
      .cookie("accessToken", newAccessToken, getCookieOptions(15 * 60 * 1000))
      .cookie(
        "refreshToken",
        newRefreshToken,
        getCookieOptions(30 * 24 * 60 * 60 * 1000),
      );

    req.userId = user.id;
    return next();
  };

  if (!accessToken) {
    try {
      await refreshSession();
      return;
    } catch {
      return next(
        createError(
          "You are not an authenticated user.",
          401,
          errorCode.unauthenticated,
        ),
      );
    }
  }

  try {
    const decoded = jwt.verify(
      accessToken,
      process.env.ACCESS_TOKEN_SECRET!,
    ) as {
      id: number;
    };

    if (!decoded?.id || isNaN(Number(decoded.id))) {
      return next(
        createError(
          "You are not an authenticated user.",
          401,
          errorCode.unauthenticated,
        ),
      );
    }

    req.userId = Number(decoded.id);
    return next();
  } catch (error: any) {
    if (error?.name === "TokenExpiredError") {
      try {
        await refreshSession();
        return;
      } catch {
        return next(
          createError(
            "You are not an authenticated user.",
            401,
            errorCode.unauthenticated,
          ),
        );
      }
    }

    return next(createError("Acess Token is invalid.", 400, errorCode.attack));
  }
};
