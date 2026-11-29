import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import SharedLayout from '@/components/SharedLayout';
import ProjectDetailClient from '@/components/ProjectDetailClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EmployeeProjectDetailPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/sign-in');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, username, designation, role')
    .eq('id', user.id)
    .single();

  if (!profile) {
    redirect('/sign-in');
  }

  return (
    <SharedLayout profile={profile}>
      <ProjectDetailClient projectId={id} isAdmin={profile.role === 'SUPER_ADMIN'} />
    </SharedLayout>
  );
}
