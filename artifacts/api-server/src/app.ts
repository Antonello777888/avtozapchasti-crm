import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import router from "./routes/index.js";

const app: Express = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use((req: Request, _res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (token?.startsWith("session_")) {
    const userId = parseInt(token.replace("session_", ""));
    if (!isNaN(userId)) {
      (req as any).session = { userId };
    }
  }
  next();
});

app.use("/api", router);

export default app;
