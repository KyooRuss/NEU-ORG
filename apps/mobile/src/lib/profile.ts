import { supabase } from './supabase';

export type UserRole = 'student' | 'officer' | 'admin';

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  student_no: string | null;
  role: UserRole;
  is_professor: boolean;
  // The Terms & Privacy version the user accepted, or null if they haven't yet.
  terms_version: string | null;
  // Set once the student has filled in the Profile Assessment.
  assessment_completed_at: string | null;
};

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, student_no, role, is_professor, terms_version, assessment_completed_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}
