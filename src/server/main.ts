import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import dotenv from "dotenv";

export default async function bootstrap() {
  dotenv.config({ quiet: true });
  const app = await NestFactory.create(AppModule);

  app.enableShutdownHooks();

  app.enableCors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
  });

  try {
    await app.listen(3000, "127.0.0.1");
  } catch (err) {
    await app.close();
    process.exitCode = 1;
  }
}
