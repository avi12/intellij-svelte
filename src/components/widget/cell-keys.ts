/**
 * The key a cell is named by, so the control draws it in the right row: a list's by the row's index, a table's by its
 * row and column. The host spells the same keys (`CellKeys.kt`).
 *
 * @param index - The index of the row.
 * @returns The key of the cell of that row.
 */
export function itemCellKey(index: number) {
  return String(index);
}

/**
 * The key of the cell of one row and column of a table.
 *
 * @param position - The zero-based row and column.
 * @param position.row - The index of the row.
 * @param position.column - The index of the column.
 * @returns The key of that cell.
 */
export function tableCellKey({ row, column }: { row: number; column: number }) {
  return `${row}:${column}`;
}
