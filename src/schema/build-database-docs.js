function escapeMarkdownCell(text) {
  // 원래 역슬래시를 먼저 보존한 뒤, 이름 속 |가 표의 구분자가 되지 않게 한다.
  return text.replaceAll("\\", "\\\\").replaceAll("|", "\\|");
}

function buildTableMarkdown(table) {
  const tableNameText = escapeMarkdownCell(table.tableName);
  const columnsText = table.columns
    .map((column) => {
      const columnNameText = escapeMarkdownCell(column.name);
      const nullableText =
        column.notNull || column.type === "auto" ? "불가" : "가능";
      const primaryKeyText = column.type === "auto" ? "PK" : "-";
      const referenceText = column.reference
        ? escapeMarkdownCell(
            `${column.reference.refTableName}.${column.reference.refColumnName}`,
          )
        : "-";
      return `| ${columnNameText} | ${column.type} | ${nullableText} | ${primaryKeyText} | ${referenceText} |`;
    })
    .join("\n");

  // 테이블 제목과 표 머리글 아래에 컬럼별 행을 붙여 문서를 반환한다.
  return `## ${tableNameText}

| 컬럼명 | 스키마 타입 | NULL 허용 | 기본키(PK) | 참조 대상(FK) |
| --- | --- | --- | --- | --- |
${columnsText}
`;
}

export function buildDatabaseDocs(tables) {
  const tablesText = tables
    .map((table) => {
      return buildTableMarkdown(table);
    })
    .join("\n");

  return `# DB 명세서
  
${tablesText}
`;
}
