import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { SchemaService } from "./schema.service.js";

export default async function bootstrap() {
  try {
    process.loadEnvFile();
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      throw err;
    }
  }

  const port = Number(process.env.API_PORT?.trim() || 3000);

  if (!Number.isInteger(port)) {
    console.error(
      `API_PORT는 정수여야 합니다. 문자나 소수 없이 입력해 주세요. 예: 3000`,
    );
    process.exitCode = 1;
    return;
  }

  if (port < 1 || port > 65535) {
    console.error(`API_PORT는 1~65535 사이의 정수로 입력해 주세요. 예: 3000`);
    process.exitCode = 1;
    return;
  }
  const app = await NestFactory.create(AppModule);

  app.enableShutdownHooks();

  app.enableCors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
  });

  try {
    await app.listen(port, "127.0.0.1");
    console.log(`Nanuk 서버 실행: http://127.0.0.1:${port}`);

    const schemaService = app.get(SchemaService);

    const tables = schemaService.getTables();

    for (const table of tables) {
      console.log("GET /" + table.tableName);
      console.log("POST /" + table.tableName);
      const hasAutoColumn = table.columns.some((column) => {
        return column.type === "auto";
      });
      if (hasAutoColumn) {
        console.log(`PATCH /${table.tableName}/:id`);
        console.log(`DELETE /${table.tableName}/:id`);
      }
    }
  } catch (err) {
    if (err instanceof Error && "code" in err && err.code === "EADDRINUSE") {
      console.error(
        `${port}번 포트를 이미 사용 중입니다. 실행 중인 서버를 종료하거나 API_PORT를 다른 값으로 변경해 주세요.`,
      );
    }
    await app.close();
    process.exitCode = 1;
  }
}
