import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

export const getSettingStatus = async (key: string) => {
  const normalizedKey = typeof key === "string" ? key.trim() : "";
  if (!normalizedKey) {
    return null;
  }

  return prisma.setting.findUnique({
    where: { key: normalizedKey },
  });
};

export const createOrUpdateSettingStatus = async (
  key: string,
  value: string,
) => {
  const normalizedKey = typeof key === "string" ? key.trim() : "";
  if (!normalizedKey) {
    throw new Error("Setting key is required");
  }

  return prisma.setting.upsert({
    where: { key: normalizedKey },
    update: {
      value,
    },
    create: {
      key: normalizedKey,
      value,
    },
  });
};
