export type ParsedTask = {
  title: string;
  owner: string | null;
  due_date: string | null;
};

export type ParseResult =
  | { success: true; tasks: ParsedTask[] }
  | {
      success: false;
      error: 'CLI_UNAVAILABLE' | 'TIMEOUT' | 'INVALID_JSON' | 'BUSY';
      rawOutput?: string;
    };
