import {
  existsSync,
  writeFileSync,
  readFileSync,
  appendFileSync,
} from "node:fs";

import { parseEnv } from "node:util";

import {
  outro,
  intro,
  log,
  isCancel,
  confirm,
  cancel,
  password,
  text,
} from "@clack/prompts";

// 비밀번호를 변형하지 않고, dotenv가 원래 값으로 읽을 수 있는 표기를 찾는다.
function encodePassword(password) {
  // 이 입력 기능은 한 줄짜리 비밀번호를 대상으로 한다.
  if (/[\r\n]/.test(password)) return undefined;

  // 작은따옴표, 백틱, 큰따옴표 순으로 시도한다.
  // 값 안에 포함된 따옴표는 감싸는 기호로 사용하지 않는다.
  for (const quote of ["'", "`", '"']) {
    if (password.includes(quote)) continue;

    const candidate = quote + password + quote;
    // 큰따옴표 안의 역슬래시 등도 해석될 수 있으므로 실제 파싱 결과로 검증한다.
    if (parseEnv("DB_PASSWORD=" + candidate).DB_PASSWORD === password) {
      return candidate;
    }
  }

  // 정확히 보존할 방법을 찾지 못했으면 호출한 쪽에서 파일 생성을 중단한다.
  return undefined;
}

export default async function init() {
  const gitignoreContent = `.env\n`;

  const schemaContent = `table posts {
  id auto
  title varchar(100) NOT NULL
  content text
}
  `;

  const schemaPath = process.cwd() + "/schema.nanuk";

  const schemaExists = existsSync(schemaPath);

  intro("초기 설정을 시작합니다.");

  // 1. 비밀번호가 들어갈 .env를 Git 제외 목록에 등록한다.
  if (!existsSync(process.cwd() + "/.gitignore")) {
    try {
      writeFileSync(process.cwd() + "/.gitignore", gitignoreContent, {
        encoding: "utf8",
        flag: "wx",
      });
      log.success(".gitignore를 생성하고 .env 제외 규칙을 추가했습니다.");
    } catch (err) {
      process.exitCode = 1;
      log.error(`.gitignore 파일을 생성하지 못했습니다 (${err.code})`);
      return;
    }
  } else {
    try {
      const gitignorePath = process.cwd() + "/.gitignore";
      const content = readFileSync(gitignorePath, "utf8");

      // 줄 단위로 비교해야 .env.example이나 주석을 .env 규칙으로 착각하지 않는다.
      // /\r?\n/은 Windows와 macOS의 줄바꿈을 모두 나눈다.
      const lines = content.split(/\r?\n/);
      const hasEnvRule = lines.some((line) => line.trim() === ".env");

      if (!hasEnvRule) {
        // 기존 파일의 줄바꿈 방식을 따르고, 마지막 줄에 규칙이 붙지 않게 한다.
        const newline = content.includes("\r\n") ? "\r\n" : "\n";
        const separator =
          content.length > 0 && !content.endsWith("\n") ? newline : "";
        appendFileSync(gitignorePath, separator + ".env" + newline, "utf8");
        log.success("기존 .gitignore에 .env 제외 규칙을 추가했습니다.");
      }
    } catch (err) {
      process.exitCode = 1;
      log.error(`.gitignore 파일을 읽거나 수정하지 못했습니다 (${err.code})`);
      return;
    }
  }

  if (schemaExists) {
    log.info("schema.nanuk이 이미 있어 기존 내용을 유지합니다.");
  } else {
    let schemaAnswer;

    try {
      schemaAnswer = await confirm({
        message: "예시 schema.nanuk 파일을 만들까요?",
        initialValue: false,
      });

      if (isCancel(schemaAnswer)) {
        cancel(
          "예시 스키마 설정을 취소했습니다. 스키마 파일은 생성하지 않았습니다.",
        );
        process.exitCode = 130;
        return;
      }

      if (schemaAnswer) {
        writeFileSync(schemaPath, schemaContent, { flag: "wx" });
        log.success("예시 schema.nanuk 파일을 생성했습니다.");
      } else {
        log.info("예시 스키마 생성을 건너뜁니다.");
      }
    } catch (err) {
      log.error(`파일 생성에 실패했습니다 (${err.code})`);
      process.exitCode = 1;
      return;
    }
  }

  if (existsSync(process.cwd() + "/.env")) {
    // 2. 기존 설정은 덮어쓰지 않고 질문 전에 종료한다.
    outro(
      ".env가 이미 있어 기존 설정을 유지합니다.\n설정을 확인하려면 nanuk doctor를 실행해 주세요.",
    );
    return;
  }

  // 질문이 끝난 뒤 .env를 만들 때도 사용할 값이다.
  let dbHost;
  let dbPort;
  let dbUser;
  let dbName;
  let frontendOrigin;
  let apiPort;

  try {
    const hostAnswer = await text({
      message: "MySQL 주소를 입력해 주세요 (기본값: 127.0.0.1):",
      placeholder: "127.0.0.1",
      defaultValue: "127.0.0.1",
    });

    if (isCancel(hostAnswer)) {
      cancel("작업이 취소되었습니다.");
      process.exitCode = 130;
      return;
    }

    dbHost = hostAnswer.trim() || "127.0.0.1";

    const portAnswer = await text({
      message: "PORT 번호를 입력해주세요 (기본값: 3306):",
      placeholder: "3306",
      validate(value) {
        // 아무 키도 안 눌렀으면 value가 undefined라 trim() 전에 ?? ""로 보호한다.
        const n = Number((value ?? "").trim() || "3306");
        if (!Number.isInteger(n)) return "정수로 입력해 주세요";
        if (n < 1 || n > 65535) return "1~65535 사이로 입력해 주세요";
      },
    });

    if (isCancel(portAnswer)) {
      cancel("작업이 취소되었습니다.");
      process.exitCode = 130;
      return;
    }

    dbPort = Number(portAnswer.trim() || 3306);

    // Number("abc")는 NaN이 된다. isInteger는 NaN과 소수를 모두 거른다.
    if (!Number.isInteger(dbPort)) {
      log.error(
        "PORT는 정수여야 합니다. 문자나 소수 없이 입력해 주세요. 예: 3306",
      );
      process.exitCode = 1;
      return;
    }

    if (dbPort < 1 || dbPort > 65535) {
      log.error("포트는 1~65535 사이의 정수로 입력해 주세요. 예: 3306");
      process.exitCode = 1;
      return;
    }

    const userAnswer = await text({
      message: "MySQL 사용자 이름을 입력해 주세요:",
      validate(value) {
        if (!(value ?? "").trim()) return "사용자 이름을 입력해 주세요";
      },
    });

    if (isCancel(userAnswer)) {
      cancel("작업이 취소되었습니다.");
      process.exitCode = 130;
      return;
    }

    dbUser = userAnswer.trim();

    const nameAnswer = await text({
      message: "사용할 데이터베이스 이름을 입력해 주세요. 예: board_db:",
      validate(value) {
        if (!(value ?? "").trim()) return "데이터베이스 이름을 입력해 주세요";
      },
    });

    if (isCancel(nameAnswer)) {
      cancel("작업이 취소되었습니다.");
      process.exitCode = 130;
      return;
    }

    dbName = nameAnswer.trim();

    const frontendOriginAnswer = await text({
      message:
        "프론트엔드 주소를 입력해 주세요 (기본값: http://localhost:5173):",
      validate(value) {
        const url = (value ?? "").trim() || "http://localhost:5173"; // 1. 기본값 치환
        try {
          const parsed = new URL(url);
          if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return "http:// 또는 https://를 사용해 주세요";
          }
        } catch {
          return "올바른 주소 형식이 아닙니다. 예: http://localhost:5173";
        }
      },
    });

    if (isCancel(frontendOriginAnswer)) {
      cancel("작업이 취소되었습니다.");
      process.exitCode = 130;
      return;
    }

    frontendOrigin = frontendOriginAnswer.trim() || "http://localhost:5173";

    // validate에서 이미 http/https만 통과시켰으므로 여기서는 origin만 정규화한다.
    frontendOrigin = new URL(frontendOrigin).origin;

    const apiPortAnswer = await text({
      message: "Nanuk API 포트를 입력해 주세요 (기본값: 3000):",
      placeholder: "3000",
      validate(value) {
        const n = Number((value ?? "").trim() || "3000"); // ← 직접 기본값 치환부터
        if (!Number.isInteger(n)) return "정수로 입력해 주세요";
        if (n < 1 || n > 65535) return "1~65535 사이로 입력해 주세요";
      },
    });

    if (isCancel(apiPortAnswer)) {
      cancel("작업이 취소되었습니다.");
      process.exitCode = 130;
      return;
    }

    apiPort = Number(apiPortAnswer.trim() || 3000);

    if (!Number.isInteger(apiPort)) {
      log.error(
        `API_PORT는 정수여야 합니다. 문자나 소수 없이 입력해 주세요. 예: 3000`,
      );
      process.exitCode = 1;
      return;
    }

    if (apiPort < 1 || apiPort > 65535) {
      log.error(`API_PORT는 1~65535 사이의 정수로 입력해 주세요. 예: 3000`);
      process.exitCode = 1;
      return;
    }
  } catch (err) {
    log.error("DB 접속 정보 입력 중 오류가 발생했습니다.");
    process.exitCode = 1;
    return;
  }

  // 4. 비밀번호는 화면에 숨겨 입력받고, 공백도 원본 그대로 보존한다.
  let dbPassword;

  try {
    dbPassword = await password({
      message: "MySQL 비밀번호를 입력해 주세요 (없으면 엔터):",
      mask: "*",
    });

    if (isCancel(dbPassword)) {
      cancel("입력이 취소되었습니다.");
      process.exitCode = 130;
      return;
    }
  } catch (err) {
    process.exitCode = 1;
    log.error("비밀번호 입력 중 오류가 발생했습니다");
    return;
  }

  // 5. 특수문자를 포함한 비밀번호가 .env에서 동일하게 읽히는지 검사한다.
  const passwordForEnv = encodePassword(dbPassword);
  if (passwordForEnv === undefined) {
    log.error(
      "이 비밀번호의 문자 조합은 현재 .env 저장 방식으로 정확히 보존할 수 없습니다. 파일을 생성하지 않았습니다.",
    );
    process.exitCode = 1;
    return;
  }

  const envContent = `DB_HOST=${dbHost}
DB_PORT=${dbPort}
DB_USER=${dbUser}
DB_PASSWORD=${passwordForEnv}
DB_NAME=${dbName}
FRONTEND_ORIGIN=${frontendOrigin}
API_PORT=${apiPort}
`;

  // 파일에 쓰기 직전에도 전체 설정을 다시 읽어 비밀번호가 그대로인지 확인한다.
  if (parseEnv(envContent).DB_PASSWORD !== dbPassword) {
    log.error(
      "비밀번호 저장 검증에 실패했습니다. .env 파일을 생성하지 않았습니다.",
    );
    process.exitCode = 1;
    return;
  }

  // 6. 모든 입력이 유효할 때만 저장한다. wx는 기존 파일 덮어쓰기를 막는다.
  try {
    writeFileSync(process.cwd() + "/.env", envContent, {
      encoding: "utf8",
      flag: "wx",
    });
    log.success(".env 파일을 생성했습니다.");
    outro(
      "DB_USER, DB_PASSWORD, DB_NAME을 확인하고 nanuk doctor를 실행해 주세요.",
    );
  } catch (err) {
    process.exitCode = 1;
    log.error(`.env 파일을 생성하지 못했습니다 (${err.code})`);
  }
}
