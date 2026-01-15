import { createClient } from '@supabase/supabase-js';

// Verificar se as variáveis de ambiente estão definidas
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Criar cliente apenas se as credenciais existirem
export const supabase = supabaseUrl && supabaseAnonKey 
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

// Types
export type AudioContent = {
  id: string;
  title: string;
  description: string;
  category: 'meditation' | 'music' | 'nature' | 'story';
  duration: string;
  imageUrl: string;
  audioUrl: string;
  created_at?: string;
};

export type SleepRecord = {
  id: string;
  user_id: string;
  date: string;
  duration: number;
  quality: number;
  deepSleep: number;
  lightSleep: number;
  rem: number;
  awake: number;
  created_at?: string;
};

export type UserFavorite = {
  id: string;
  user_id: string;
  content_id: string;
  created_at?: string;
};
