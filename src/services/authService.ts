import { PrismaClient } from "../generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import "dotenv/config";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({
  adapter,
});

export const getUserByPhone = async (phone?: string | null) => {
  const normalizedPhone = typeof phone === "string" ? phone.trim() : "";
  if (!normalizedPhone) {
    return null;
  }

  return await prisma.user.findUnique({
    where: { phone: normalizedPhone },
  });
};

export const createOtp = async (otpData: any) => {
  return await prisma.otp.create({
    data: otpData,
  });
};

export const getOtpByPhone = async (phone: string) => {
  return await prisma.otp.findUnique({
    where: {
      phone: phone,
    },
  });
};

export const updateOtp = async (identifier: string | number, otpData: any) => {
  const isId =
    typeof identifier === "number" ||
    (typeof identifier === "string" && identifier.length > 12);

  if (isId) {
    return await prisma.otp.update({
      where: { id: Number(identifier) },
      data: otpData,
    });
  } else {
    const phoneStr = String(identifier);
    return await prisma.otp.upsert({
      where: { phone: phoneStr },
      update: otpData,
      create: {
        phone: phoneStr,
        otp: otpData.otp || "",
        rememberToken: otpData.rememberToken || "",
        count: otpData.count || 1,
        error: otpData.error || 0,
      },
    });
  }
};

export const createUser = async (userData: any) => {
  return await prisma.user.create({
    data: userData,
  });
};

export const updateUser = async (phoneOrId: string | number, userData: any) => {
  const isPhone = typeof phoneOrId === "string";
  return await prisma.user.update({
    where: isPhone
      ? { phone: phoneOrId as string }
      : { id: phoneOrId as number },
    data: userData,
  });
};

export const getUserById = async (id: number) => {
  return await prisma.user.findUnique({
    where: {
      id: id,
    },
  });
};
