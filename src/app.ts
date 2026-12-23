import express, { Request, Response, NextFunction } from "express";
import helmet from "helmet";
import compression from "compression";
import cors from "cors";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import i18next from "i18next";
import Backend from "i18next-fs-backend";
import middleware from "i18next-http-middleware";
import path from "path";
import cron from "node-cron";

import { limiter } from "./middlewares/rateLimiter";
import routes from "./routes/v1";
import {
  createOrUpdateSettingStatus,
  getSettingStatus,
} from "./services/settingService";

export const app = express();

app.set("view engine", "ejs");
app.set("views", "src/views");

const whitelist = ["http://example1.com", "http://localhost:5173"];
const corsOptions = {
  origin(
    origin: string | undefined,
    callback: (err: Error | null, origin?: boolean) => void,
  ) {
    if (!origin) return callback(null, true);
    if (whitelist.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
};

app
  .use(morgan("dev"))
  .use(express.urlencoded({ extended: true }))
  .use(express.json())
  .use(cookieParser())
  .use(cors(corsOptions))
  .use(helmet())
  .use(compression())
  .use(limiter);

i18next
  .use(Backend)
  .use(middleware.LanguageDetector)
  .init({
    backend: {
      loadPath: path.join(
        process.cwd(),
        "src/locales",
        "{{lng}}",
        "{{ns}}.json",
      ),
    },
    detection: {
      order: ["querystring", "cookie"],
      caches: ["cookie"],
    },
    fallbackLng: "en",
    preload: ["en", "mm"],
  });

app.use(middleware.handle(i18next));

app.use((req, res, next) => {
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  next();
});

app.use(express.static("public"));
app.use(express.static("uploads"));

app.use(routes);
app.use(
  "/optimize",
  express.static(path.join(__dirname, "../uploads/optimize")),
);

app.use((error: any, req: Request, res: Response, next: NextFunction) => {
  console.error("[ERROR HANDLER]:", error);
  const status = error.status || error.statusCode || 500;
  const message = error.message || "Server Error";
  const errorCode = error.code || "Error_Code";
  res.status(status).json({ message, error: errorCode });
});

cron.schedule("* * * * *", async () => {
  try {
    console.log("Running a task every minutes for testing purpose");
    const setting = await getSettingStatus("maintenance");
    if (setting?.value === "true") {
      await createOrUpdateSettingStatus("maintenance", "false");
      console.log("Now maintenance mode is off.");
    }
  } catch (err) {
    console.error("[CRON ERROR]:", err);
  }
});
