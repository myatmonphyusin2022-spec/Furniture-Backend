import { redis } from "../config/redisClient";

export const getOrSetCache = async (key: any, cb: any) => {
  try {
    const cachedData = await redis.get(key);
    if (cachedData) {
      console.log("Cache hit");
      return JSON.parse(cachedData);
    }
  } catch (error) {
    console.error("Redis GET error:", error);
  }

  console.log("Cache miss");
  const freshData = await cb();

  try {
    await redis.setex(key, 3600, JSON.stringify(freshData));
  } catch (error) {
    console.error("Redis SETEX error:", error);
  }

  return freshData;
};
