import mysql from "mysql2/promise";
import {
  intro,
  outro,
  log,
  note,
  confirm,
  isCancel,
  cancel,
} from "@clack/prompts";

export default async function main() {
  try {
    process.loadEnvFile();
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
  }

  let connection;

  // 접속 정보가 부족하면 SQL 미리보기와 확인 질문 전에 종료한다.
  // DB_NAME은 아래에서 별도로 검사하고, 빈 비밀번호는 허용한다.
  const requiredKeys = ["DB_HOST", "DB_PORT", "DB_USER"];
  const missingKeys = requiredKeys.filter((key) => {
    return !process.env[key] || !process.env[key].trim();
  });

  if (missingKeys.length > 0) {
    log.error(
      `필수 설정이 빠져 있습니다: ${missingKeys.join(", ")}\n.env 또는 터미널 환경변수에 값을 설정해 주세요.`,
    );
    process.exitCode = 1;
    return;
  }

  // 검증한 숫자를 실제 연결에도 그대로 사용한다.
  const port = Number(process.env.DB_PORT);
  if (!Number.isInteger(port)) {
    log.error(
      "DB_PORT는 정수여야 합니다. 문자나 소수 없이 입력해 주세요. 예: 3306",
    );
    process.exitCode = 1;
    return;
  }

  if (port < 1 || port > 65535) {
    log.error(
      "DB_PORT는 1~65535 사이여야 합니다. MySQL 접속 포트를 확인해 주세요.",
    );
    process.exitCode = 1;
    return;
  }

  const dbName = process.env.DB_NAME;

  if (!dbName || !dbName.trim()) {
    log.error("DB_NAME이 비어 있습니다. 생성할 DB 이름을 입력해 주세요.");
    process.exitCode = 1;
    return;
  }

  // [^...]는 허용 목록 밖의 문자를 찾는다. 공백과 줄바꿈도 거부한다.
  if (/[^a-zA-Z0-9_]/.test(dbName)) {
    log.error(
      "DB_NAME에는 영문, 숫자, 밑줄(_)만 사용할 수 있습니다. 예: board_db",
    );
    process.exitCode = 1;
    return;
  }

  if (dbName.length > 64) {
    log.error("DB_NAME은 64자 이하여야 합니다.");
    process.exitCode = 1;
    return;
  }
  intro("DB 생성을 시작합니다.");

  log.info(`생성할 DB: ${dbName}`);

  const sql = `CREATE DATABASE ${mysql.escapeId(dbName)} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`;

  note(sql, "실행할 SQL");

  try {
    const answer = await confirm({
      message: "이 DB를 생성할까요?",
      initialValue: false,
    });

    if (isCancel(answer)) {
      cancel("DB 생성을 취소했습니다");
      process.exitCode = 130;
      return;
    }

    if (!answer) {
      log.info("DB 생성을 취소했습니다");
      return;
    }
  } catch (err) {
    log.error("DB 생성 확인 입력 중 오류가 발생했습니다.");
    process.exitCode = 1;
    return;
  }

  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    });

    await connection.query(sql);
    log.success(`DB를 생성했습니다: ${dbName}`);
    outro("DB 생성을 완료했습니다.");
  } catch (err) {
    process.exitCode = 1;
    if (err.code === "ER_DB_CREATE_EXISTS") {
      log.error(`이미 존재하는 데이터베이스입니다: ${dbName}`);
      return;
    } else if (err.code === "ER_DBACCESS_DENIED_ERROR") {
      log.error(
        "이 데이터베이스를 생성할 권한이 없습니다. DB_USER 계정에 해당 DB의 CREATE 권한이 있는지 확인해 주세요.",
      );
      return;
    } else if (err.code === "ER_ACCESS_DENIED_ERROR") {
      log.error(
        "MySQL 인증에 실패했습니다. DB_USER·DB_PASSWORD와 계정의 접속 허용 설정을 확인해 주세요.",
      );
      return;
    } else if (err.code === "ECONNREFUSED") {
      log.error(
        "MySQL 연결이 거부되었습니다. 서버가 실행 중인지, DB_HOST와 DB_PORT가 맞는지 확인해 주세요.",
      );
      return;
    } else if (err.code === "ETIMEDOUT") {
      log.error(
        "MySQL 연결 응답을 기다리다 시간이 초과됐습니다.\nDB_HOST·DB_PORT와 네트워크·방화벽 설정을 확인해 주세요.",
      );
      return;
    } else {
      log.error(err.code);
      return;
    }
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}
