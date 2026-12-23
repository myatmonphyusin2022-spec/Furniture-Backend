import { Request, Response, NextFunction } from "express";
import { body, query, param, validationResult } from "express-validator";

import { errorCode } from "../../config/errorCode";
import { checkUserIfNotExist } from "../../utils/auth";
import { checkModelIfExists } from "../../utils/check";
import { createError } from "../../utils/error";
import { getUserById } from "../../services/authService";
import { getOrSetCache } from "../../utils/cache";
import {
  getCategoryList,
  getProductsList,
  getProductWithRelations,
  getTypeList,
} from "../../services/productService";
import {
  addProductToFavourite,
  removeProductFromFavourite,
} from "../../services/userService";
import { cacheQueue } from "../../jobs/queues/cachQueue";

interface CustomRequest extends Request {
  userId?: number;
}

export const getProduct = [
  param("id", "Product ID is required.").isInt({ gt: 0 }),
  async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req).array({ onlyFirstError: true });
      if (errors.length > 0) {
        return next(createError(errors[0].msg, 400, errorCode.invalid));
      }

      const productId = req.params.id;
      const userId = req.userId;
      if (!userId) {
        return next(
          createError("Unauthorized", 401, errorCode.unauthenticated),
        );
      }

      const user = await getUserById(userId);
      checkUserIfNotExist(user);

      const cacheKey = `products:${JSON.stringify(productId)}`;
      const product = await getOrSetCache(cacheKey, async () => {
        return await getProductWithRelations(+productId, user!.id);
      });

      checkModelIfExists(product);

      res.status(200).json({ message: "Product Detail", product });
    } catch (error) {
      next(error);
    }
  },
];

export const getProductsByPagination = [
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
      const category = req.query.category;
      const type = req.query.type;

      // Guest / public access ကိုလည်း ခွင့်ပြုထားပြီး userId ပါလာမှ user ကို စစ်မည်
      const userId = req.userId;
      if (userId) {
        const user = await getUserById(userId);
        checkUserIfNotExist(user);
      }

      let categoryList: number[] = [];
      let typeList: number[] = [];

      if (category) {
        categoryList = category
          .toString()
          .split(",")
          .map((c) => Number(c))
          .filter((c) => c > 0);
      }

      if (type) {
        typeList = type
          .toString()
          .split(",")
          .map((t) => Number(t))
          .filter((t) => t > 0);
      }

      console.log("categoryList -----", categoryList);

      const where = {
        AND: [
          categoryList.length > 0 ? { categoryId: { in: categoryList } } : {},
          typeList.length > 0 ? { typeId: { in: typeList } } : {},
        ],
      };

      const options = {
        where,
        take: +limit + 1,
        skip: lastCursor ? 1 : 0,
        cursor: lastCursor ? { id: +lastCursor } : undefined,
        select: {
          id: true,
          name: true,
          description: true,
          price: true,
          discount: true,
          status: true,
          images: {
            select: {
              id: true,
              path: true,
            },
            take: 1,
          },
        },
        orderBy: {
          id: "desc",
        },
      };

      const cacheKey = `products:${JSON.stringify(req.query)}`;
      const products = await getOrSetCache(cacheKey, async () => {
        return await getProductsList(options);
      });

      const hasNextPage = products.length > +limit;

      if (hasNextPage) {
        products.pop();
      }

      const nextCursor =
        products.length > 0 ? products[products.length - 1].id : null;

      res.status(200).json({
        message: "Get All infinite products",
        hasNextPage,
        nextCursor,
        prevCursor: lastCursor,
        products,
      });
    } catch (error) {
      next(error);
    }
  },
];

export const getCategoryType = async (
  req: CustomRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const categories = await getCategoryList();
    const types = await getTypeList();

    res.status(200).json({
      message: "Category & Types",
      categories,
      types,
    });
  } catch (error) {
    next(error);
  }
};

export const toggleFavourite = [
  body("productId", "Product ID must not be empty.").isInt({ gt: 0 }),
  body("favourite", "Favourite must not be empty.").isBoolean(),
  async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req).array({ onlyFirstError: true });
      if (errors.length > 0) {
        return next(createError(errors[0].msg, 400, errorCode.invalid));
      }

      const userId = req.userId;
      if (!userId) {
        return next(
          createError("Unauthorized", 401, errorCode.unauthenticated),
        );
      }

      const user = await getUserById(userId);
      checkUserIfNotExist(user);

      const { productId, favourite } = req.body;

      if (favourite) {
        await addProductToFavourite(user!.id, productId);
      } else {
        await removeProductFromFavourite(user!.id, productId);
      }

      await cacheQueue.add(
        "invalidate-product-cache",
        {
          pattern: "products:*",
        },
        {
          jobId: `invalidate-${Date.now()}`,
          priority: 1,
        },
      );

      res.status(200).json({
        message: favourite
          ? "Successfully added favourite"
          : "Successfully removed favourite",
      });
    } catch (error) {
      next(error);
    }
  },
];
