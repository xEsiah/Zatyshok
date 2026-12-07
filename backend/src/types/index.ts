import { Request } from "express";

export interface UserPayload {
  id: number;
  username: string;
  email: string;
  profile_picture: string | null;
  role: "him" | "her" | "art" | "default" | "artFR";
  isApproved: number;
  is_admin?: number;
  app_version?: string | null;
  last_login_at?: string | null;
  last_seen_at?: string | null;
  spotify_access_token?: string;
  spotify_refresh_token?: string;
  created_at?: string;
  google_sub?: string | null;
  google_access_token?: string | null;
  google_refresh_token?: string | null;
  google_calendar_id?: string | null;
  google_calendar_name?: string | null;
  google_sync_token?: string | null;
  google_channel_id?: string | null;
  google_channel_expiry?: string | null;
  google_linked_at?: string | null;
  google_auth_error?: number | null;
  apple_username?: string | null;
  apple_password_enc?: string | null;
  apple_calendar_href?: string | null;
  apple_calendar_name?: string | null;
  apple_linked_at?: string | null;
  apple_auth_error?: number | null;
}

declare global {
  namespace Express {
    interface Request {
      user: UserPayload;
    }
  }
}

export {};
