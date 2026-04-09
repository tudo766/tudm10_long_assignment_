export type ColumnDef = {
    name: string;
    type: string;
    primary?: boolean;
    autoIncrement?: boolean;
    unique?: boolean;
    nullable?: boolean;
    default?: string | number | boolean | null;
  };
  
  export type RelationDef = {
    column: string;
    references: {
      table: string;
      column: string;
    };
    onDelete?: string;
  };
  
  export type TableDef = {
    name: string;
    columns: ColumnDef[];
    relations?: RelationDef[];
  };
  
  export type AppSchema = {
    tables: TableDef[];
  };