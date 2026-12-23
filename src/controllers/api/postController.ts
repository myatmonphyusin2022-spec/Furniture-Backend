import { Request, Response, NextFunction } from "express";
import { query, param, validationResult } from "express-validator";

import { errorCode } from "../../config/errorCode";
import { checkUserIfNotExist } from "../../utils/auth";
import { checkModelIfExists } from "../../utils/check";
import { createError } from "../../utils/error";
import { getUserById } from "../../services/authService";
import { getPostList, getPostWithRelations } from "../../services/postService";
import { getOrSetCache } from "../../utils/cache";

interface CustomRequest extends Request {
  userId?: number;
}

export const getPost = [
  param("id", "Post ID is required.").isInt({ gt: 0 }),
  async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req).array({ onlyFirstError: true });
      if (errors.length > 0) {
        return next(createError(errors[0].msg, 400, errorCode.invalid));
      }

      const postId = req.params.id;

      // Guest / public access ကိုလည်း ခွင့်ပြုထားပြီး userId ပါလာမှ user ကို စစ်မည်
      const userId = req.userId;
      if (userId) {
        const user = await getUserById(userId);
        checkUserIfNotExist(user);
      }

      const cacheKey = `posts:${JSON.stringify(postId)}`;
      const post = await getOrSetCache(cacheKey, async () => {
        return await getPostWithRelations(+postId);
      });

      checkModelIfExists(post);

      res.status(200).json({ message: "Post Detail", post });
    } catch (error) {
      next(error);
    }
  },
];

export const getPostsByPagination = [
  query("page", "Page number must be unsigned integer.")
    .isInt({ gt: 0 })
    .optional(),
  query("limit", "Limit number must be unsigned integer.")
    .isInt({ gt: 0 })
    .optional(),
  async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req).array({ onlyFirstError: true });
      if (errors.length > 0) {
        return next(createError(errors[0].msg, 400, errorCode.invalid));
      }

      const page = req.query.page || 1;
      const limit = req.query.limit || 5;

      // Guest / public access ကိုလည်း ခွင့်ပြုထားပြီး userId ပါလာမှ user ကို စစ်မည်
      const userId = req.userId;
      if (userId) {
        const user = await getUserById(userId);
        checkUserIfNotExist(user);
      }

      const skip = (+page - 1) * +limit;
      const options = {
        skip,
        take: +limit + 1,
        select: {
          id: true,
          title: true,
          content: true,
          image: true,
          updatedAt: true,
          author: {
            select: {
              fullName: true,
            },
          },
        },
        orderBy: {
          updatedAt: "desc",
        },
      };

      const cacheKey = `posts:${JSON.stringify(req.query)}`;
      const posts = await getOrSetCache(cacheKey, async () => {
        return await getPostList(options);
      });

      const hasNextPage = posts.length > +limit;
      let nextPage = null;
      const previousPage = +page !== 1 ? +page - 1 : null;

      if (hasNextPage) {
        posts.pop();
        nextPage = +page + 1;
      }

      res.status(200).json({
        message: "Get All Posts",
        currentPage: page,
        previousPage,
        hasNextPage,
        nextPage,
        posts,
      });
    } catch (error) {
      next(error);
    }
  },
];

export const getInfinitePostsByPagination = [
  query("cursor", "Cursor must be Post ID.").isInt({ gt: 0 }).optional(),
  query("limit", "Limit number must be unsigned integer.")
    .isInt({ gt: 0 })
    .optional(),
  async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req).array({ onlyFirstError: true });
      if (errors.length > 0) {
        return next(createError(errors[0].msg, 400, errorCode.invalid));
      }

      const lastCursor = req.query.cursor;
      const limit = req.query.limit || 5;

      // Guest / public access ကိုလည်း ခွင့်ပြုထားပြီး userId ပါလာမှ user ကို စစ်မည်
      const userId = req.userId;
      if (userId) {
        const user = await getUserById(userId);
        checkUserIfNotExist(user);
      }

      const options = {
        take: +limit + 1,
        skip: lastCursor ? 1 : 0,
        cursor: lastCursor ? { id: +lastCursor } : undefined,
        select: {
          id: true,
          title: true,
          content: true,
          image: true,
          updatedAt: true,
          author: {
            select: {
              fullName: true,
            },
          },
        },
        orderBy: {
          id: "desc",
        },
      };

      const cacheKey = `posts:${JSON.stringify(req.query)}`;
      const posts = await getOrSetCache(cacheKey, async () => {
        return await getPostList(options);
      });

      const hasNextPage = posts.length > +limit;

      if (hasNextPage) {
        posts.pop();
      }

      const nextCursor = posts.length > 0 ? posts[posts.length - 1].id : null;

      res.status(200).json({
        message: "Get All infinite posts",
        hasNextPage,
        nextCursor,
        prevCursor: lastCursor,
        posts,
      });
    } catch (error) {
      next(error);
    }
  },
];
