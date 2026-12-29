import type { ReactNode } from 'react';
import styles from './table.module.css';

interface TableProps {
  label: string;
  /** Names of the columns. The last column holds what can be done with a row. */
  columns: string[];
  /** One `<tr>` for each thing. On a phone each becomes a block of its own. */
  children: ReactNode;
}

export const Table = ({ label, columns, children }: TableProps) => (
  <table className={styles.table} aria-label={label}>
    <thead>
      <tr>
        {columns.map((column) => (
          <th key={column} scope="col">
            {column}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>{children}</tbody>
  </table>
);
