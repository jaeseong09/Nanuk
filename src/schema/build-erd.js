function escapeMermaidLabel(text) {
  return text.replaceAll("#", "#35;").replaceAll('"', "#quot;");
}

function buildTableErd(table, tableId) {
  const usedColumnNames = new Set(
    table.columns.map((column) => {
      return column.name;
    }),
  );
  const tableLabel = escapeMermaidLabel(table.tableName);
  const columnsText = table.columns
    .map((column, index) => {
      let columnId = "column_" + index;
      const isSimpleColumnName = /^[\p{L}_][\p{L}\p{N}_]*$/u.test(column.name);
      const reservedColumnNames = ["PK", "FK", "UK"];
      const isReservedColumnName = reservedColumnNames.includes(
        column.name.toUpperCase(),
      );
      const canUseOriginalName = isSimpleColumnName && !isReservedColumnName;

      if (!canUseOriginalName) {
        while (usedColumnNames.has(columnId)) {
          columnId = columnId + "_";
        }
      }

      const erdColumnName = canUseOriginalName ? column.name : columnId;

      usedColumnNames.add(erdColumnName);

      const columnComment = canUseOriginalName
        ? ""
        : `"${escapeMermaidLabel(column.name)}"`;

      const keyText =
        column.type === "auto" ? "PK" : column.reference ? "FK" : "";
      return `  ${column.type === "auto" ? "int" : column.type} ${erdColumnName} ${keyText} ${columnComment}`;
    })
    .join("\n");

  return `${tableId}["${tableLabel}"] {
${columnsText}
}`;
}

function buildTableRelations(table, tableIds) {
  // 참조 정보가 있는 컬럼마다 부모 테이블과의 연결선을 만든다.
  const foreignKeyColumns = table.columns.filter((column) => {
    return column.reference;
  });

  const relationLines = foreignKeyColumns.map((column) => {
    const relationLabel = escapeMermaidLabel(column.name);
    const parentTableName = column.reference.refTableName;
    const parentTableId = tableIds.get(parentTableName);
    const childTableId = tableIds.get(table.tableName);
    // NULL을 허용하면 부모가 없을 수도 있다. 부모의 자식 수는 0개 이상이다.
    const relationSymbol = column.notNull ? "||..o{" : "|o..o{";
    return `${parentTableId} ${relationSymbol} ${childTableId} : "${relationLabel}"`;
  });

  return relationLines.join("\n");
}

export function buildErd(tables) {
  const tableIds = new Map();
  tables.forEach((table, index) => {
    tableIds.set(table.tableName, "table_" + index);
  });

  const tablesText = tables
    .map((table) => {
      const tableId = tableIds.get(table.tableName);
      return buildTableErd(table, tableId);
    })
    .join("\n");

  const relationsText = tables
    .map((table) => {
      return buildTableRelations(table, tableIds);
    })
    .join("\n");

  // 테이블 상자와 연결선을 같은 ERD 문자열에 담는다.
  return `erDiagram

${tablesText}

${relationsText}`;
}
