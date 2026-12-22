export interface SpEnvelope<T> {
  success?: boolean;
  data: T;
  message?: string;
  error_code?: number;
  meta?: {
    total?: number;
    [key: string]: unknown;
  };
}

export interface SpBot {
  id: string;
  channel?: string;
  name?: string | null;
  status?: number;
  created_at?: string;
  channel_data?: {
    phone?: number | string | null;
    name?: string | null;
    about?: string | null;
    [key: string]: unknown;
  };
  inbox?: {
    total?: number;
    unread?: number;
  };
}

export interface SpFlow {
  id: string;
  bot_id: string;
  name?: string | null;
  status?: number;
  triggers?: Array<{
    id: string;
    name?: string | null;
    type?: number;
  }>;
  created_at?: string;
}

export interface SpContact {
  id: string;
  bot_id?: string;
  status?: number;
  channel_data?: {
    user_id?: string | null;
    phone?: number | string | null;
    name?: string | null;
    username?: string | null;
    [key: string]: unknown;
  };
  tags?: string[];
  variables?: Record<string, string | number | boolean> | unknown[] | null;
  is_chat_opened?: boolean;
  is_banned?: boolean;
  created_at?: string | null;
  last_activity_at?: string | null;
}

export interface SpMessage {
  id: string;
  contact_id?: string;
  bot_id?: string;
  data?: Record<string, unknown> | unknown[] | null;
  type?: string;
  direction?: number;
  status?: number;
  created_at?: string;
}

export interface SpChat {
  contact: SpContact;
  inbox_last_message?: SpMessage | null;
  inbox_unread?: number;
}
