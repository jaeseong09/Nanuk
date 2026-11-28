import { SchemaService } from "./schema.service.js";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DatabaseService } from "./database.service.js";
import { takeLast } from "rxjs";

@Injectable()
export class AppService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly schemaService: SchemaService,
  ) {}

  getHello() {
    return "Nanuk 서버 실행 중";
  }

  getPosts() {
    return this.databaseService.getPosts();
  }

  getRows(tableName: string) {
    const table = this.schemaService.findTable(tableName);
    if (!table) {
      throw new NotFoundException(
        `스키마에 등록되지 않은 테이블입니다: ${tableName}`,
      );
    }
    return this.databaseService.getRows(table.tableName);
  }

  createRow(tableName: string, data: Record<string, unknown>) {
    // 목록 조회와 동일하게 스키마에 등록된 테이블인지 먼저 확인한다.
    const table = this.schemaService.findTable(tableName);
    if (!table) {
      throw new NotFoundException(
        `스키마에 등록되지 않은 테이블입니다: ${tableName}`,
      );
    }

    if (data === null || typeof data !== "object" || Array.isArray(data)) {
      throw new BadRequestException(
        `요청 본문은 JSON 객체여야 합니다. 예: {"name":"홍길동"}`,
      );
    }

    const inputColumnNames = Object.keys(data);

    for (const columnName of inputColumnNames) {
      const schemaColumn = table.columns.find(
        (column) => columnName === column.name,
      );
      if (!schemaColumn) {
        throw new BadRequestException(
          `스키마에 등록되지 않은 컬럼입니다: ${columnName}`,
        );
      }
      if (schemaColumn.type === "auto") {
        throw new BadRequestException(
          `자동 생성 컬럼에는 값을 입력할 수 없습니다: ${columnName}`,
        );
      }

      const value = data[columnName];

      if (value === null) {
        continue;
      }

      if (schemaColumn.type === "int") {
        if (!(typeof value === "number" && Number.isInteger(value))) {
          throw new BadRequestException(
            `정수를 입력해야 하는 컬럼입니다: ${columnName}`,
          );
        }
        if (value < -2147483648 || value > 2147483647) {
          throw new BadRequestException(
            `${columnName} 컬럼은 -2147483648부터 2147483647까지의 정수를 입력해야 합니다.`,
          );
        }
      }

      if (
        schemaColumn.type === "text" ||
        schemaColumn.type.startsWith("varchar(")
      ) {
        if (typeof value !== "string") {
          throw new BadRequestException(
            `문자열을 입력해야 하는 컬럼입니다: ${columnName}`,
          );
        }

        if (schemaColumn.type === "text") {
          if (Buffer.byteLength(value, "utf8") > 65535) {
            throw new BadRequestException(
              `${columnName} 컬럼은 UTF-8 기준 65535바이트까지 입력할 수 있습니다.`,
            );
          }
        }
        if (schemaColumn.type.startsWith("varchar(")) {
          const maxLength = Number(schemaColumn.type.slice(8, -1));

          if ([...value].length > maxLength) {
            throw new BadRequestException(
              `${columnName} 컬럼은 최대 ${maxLength}자까지 입력할 수 있습니다.`,
            );
          }
        }
      }
    }

    for (const schemaColumn of table.columns) {
      if (schemaColumn.notNull && schemaColumn.type !== "auto") {
        if (
          typeof data[schemaColumn.name] === "undefined" ||
          data[schemaColumn.name] === null
        ) {
          throw new BadRequestException(
            `필수 컬럼 값이 없습니다: ${schemaColumn.name}`,
          );
        }
      }
    }
    return this.databaseService.createRow(table.tableName, data);
  }

  async updateRow(
    tableName: string,
    id: string,
    data: Record<string, unknown>,
  ) {
    // 생성 요청과 동일하게 등록된 테이블인지 확인한다.
    const table = this.schemaService.findTable(tableName);
    if (!table) {
      throw new NotFoundException(
        `스키마에 등록되지 않은 테이블입니다: ${tableName}`,
      );
    }

    const primaryKeyColumn = table.columns.find((column) => {
      return column.type === "auto";
    });

    if (!primaryKeyColumn) {
      throw new BadRequestException(
        `수정할 행을 구분하려면 auto 컬럼이 필요합니다: ${tableName}`,
      );
    }

    const rowId = Number(id);
    if (rowId < 1 || rowId > 2147483647 || !Number.isInteger(rowId)) {
      throw new BadRequestException(
        "id는 1부터 2147483647까지의 정수여야 합니다.",
      );
    }

    // Object.keys를 사용하기 전에 본문이 객체인지 확인한다.
    if (data === null || typeof data !== "object" || Array.isArray(data)) {
      throw new BadRequestException(
        `요청 본문은 JSON 객체여야 합니다. 예: {"name":"홍길동"}`,
      );
    }

    const inputColumnNames = Object.keys(data);
    if (inputColumnNames.length === 0) {
      throw new BadRequestException("수정할 컬럼을 하나 이상 입력해 주세요.");
    }

    // 수정 요청에 포함된 컬럼만 검사한다. 이름·auto 검사는 생성 요청과 같다.
    for (const columnName of inputColumnNames) {
      const schemaColumn = table.columns.find(
        (column) => columnName === column.name,
      );
      if (!schemaColumn) {
        throw new BadRequestException(
          `스키마에 등록되지 않은 컬럼입니다: ${columnName}`,
        );
      }
      if (schemaColumn.type === "auto") {
        throw new BadRequestException(
          `자동 생성 컬럼에는 값을 입력할 수 없습니다: ${columnName}`,
        );
      }

      const value = data[columnName];
      if (value === null && schemaColumn.notNull) {
        throw new BadRequestException(
          `${columnName} 컬럼은 null로 수정할 수 없습니다.`,
        );
      }

      // null 허용 컬럼은 다음 컬럼으로 넘어가고, 나머지는 생성 때와 같은 값 검사를 적용한다.
      if (value === null) {
        continue;
      }

      if (schemaColumn.type === "int") {
        if (!(typeof value === "number" && Number.isInteger(value))) {
          throw new BadRequestException(
            `정수를 입력해야 하는 컬럼입니다: ${columnName}`,
          );
        }
        if (value < -2147483648 || value > 2147483647) {
          throw new BadRequestException(
            `${columnName} 컬럼은 -2147483648부터 2147483647까지의 정수를 입력해야 합니다.`,
          );
        }
      }

      if (
        schemaColumn.type === "text" ||
        schemaColumn.type.startsWith("varchar(")
      ) {
        if (typeof value !== "string") {
          throw new BadRequestException(
            `문자열을 입력해야 하는 컬럼입니다: ${columnName}`,
          );
        }

        if (schemaColumn.type === "text") {
          if (Buffer.byteLength(value, "utf8") > 65535) {
            throw new BadRequestException(
              `${columnName} 컬럼은 UTF-8 기준 65535바이트까지 입력할 수 있습니다.`,
            );
          }
        }
        if (schemaColumn.type.startsWith("varchar(")) {
          const maxLength = Number(schemaColumn.type.slice(8, -1));

          if ([...value].length > maxLength) {
            throw new BadRequestException(
              `${columnName} 컬럼은 최대 ${maxLength}자까지 입력할 수 있습니다.`,
            );
          }
        }
      }
    }
    const result = await this.databaseService.updateRow(
      table.tableName,
      primaryKeyColumn.name,
      rowId,
      data,
    );

    if (result.affectedRows === 0) {
      throw new NotFoundException("수정할 데이터를 찾을 수 없습니다.");
    }
    return { id: rowId };
  }

  async deleteRow(tableName: string, id: string) {
    // 생성 요청과 동일하게 등록된 테이블인지 확인한다.
    const table = this.schemaService.findTable(tableName);
    if (!table) {
      throw new NotFoundException(
        `스키마에 등록되지 않은 테이블입니다: ${tableName}`,
      );
    }

    const primaryKeyColumn = table.columns.find((column) => {
      return column.type === "auto";
    });

    if (!primaryKeyColumn) {
      throw new BadRequestException(
        `삭제할 행을 구분하려면 auto 컬럼이 필요합니다: ${tableName}`,
      );
    }

    const rowId = Number(id);
    if (rowId < 1 || rowId > 2147483647 || !Number.isInteger(rowId)) {
      throw new BadRequestException(
        "id는 1부터 2147483647까지의 정수여야 합니다.",
      );
    }

    const result = await this.databaseService.deleteRow(
      table.tableName,
      primaryKeyColumn.name,
      rowId,
    );

    // 수정 요청처럼 대상이 없으면 404, 성공하면 처리한 행 번호를 반환한다.
    if (result.affectedRows === 0) {
      throw new NotFoundException("삭제할 데이터를 찾을 수 없습니다.");
    }
    return { id: rowId };
  }
}
