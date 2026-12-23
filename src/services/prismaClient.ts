import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../generated";

// 1. Initialize the pool and adapter first
const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);

const toOptimizeWebpPath = (value?: string | null): string | null => {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  const cleanName = trimmed
    .replace(/^\/?uploads\/(optimize|images)\//, "")
    .replace(/^\/?optimize\//, "")
    .trim();

  if (!cleanName || cleanName.startsWith(".")) {
    return null;
  }

  const baseName = cleanName.replace(/\.[^/.]+$/, "");
  return `/optimize/${baseName}.webp`;
};

// 2. Pass the adapter into PrismaClient
export const prisma = new PrismaClient({ adapter }).$extends({
  result: {
    user: {
      fullName: {
        needs: { firstName: true, lastName: true },
        compute(user) {
          return `${user.firstName} ${user.lastName}`;
        },
      },
      image: {
        needs: { image: true },
        compute(user) {
          return toOptimizeWebpPath(user.image) ?? user.image;
        },
      },
    },

    post: {
      image: {
        needs: { image: true },
        compute(post) {
          return toOptimizeWebpPath(post.image) ?? post.image;
        },
      },
      updatedAt: {
        needs: { updatedAt: true },
        compute(post) {
          return post.updatedAt.toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          });
        },
      },
    },
    image: {
      path: {
        needs: { path: true },
        compute(image) {
          return toOptimizeWebpPath(image.path) ?? image.path;
        },
      },
    },
  },
});