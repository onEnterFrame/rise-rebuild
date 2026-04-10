import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY!;

export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Database types
export interface DbCourse {
  id: string;
  user_id: string;
  filename: string;
  title: string | null;
  description: string | null;
  course_color: string | null;
  lesson_count: number;
  block_count: number;
  asset_count: number;
  status: 'processing' | 'ready' | 'paid' | 'building' | 'completed' | 'failed';
  course_data: Record<string, unknown> | null;
  assets_map: Record<string, string> | null;
  format_detected: string | null;
  error_message: string | null;
  paid: boolean;
  stripe_session_id: string | null;
  stripe_payment_intent_id: string | null;
  paid_at: string | null;
  price_cents: number | null;
  build_status: string | null;
  build_progress: number;
  created_at: string;
  updated_at: string;
}
