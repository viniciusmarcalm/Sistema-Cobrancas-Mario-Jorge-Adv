import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://pbqtytxdveldqsvmgvfr.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBicXR5dHhkdmVsZHFzdm1ndmZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyNzYzNjMsImV4cCI6MjA5MTg1MjM2M30._3nNUvdX9YmcecrRPESaAM9l-7C544ijCTYiKrZaGko';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
