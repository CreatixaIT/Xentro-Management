import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const path = requestUrl.pathname

  // Allow public routes
  const publicPaths = ['/', '/sign-up', '/sign-in', '/forgot-password', '/reset-password', '/verify-email', '/pending-approval', '/auth/callback']
  if (publicPaths.some(p => path.startsWith(p))) {
    return NextResponse.next()
  }

  // Create Supabase client
  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: any) {
          request.cookies.set({
            name,
            value,
            ...options,
          })
          response.cookies.set({
            name,
            value,
            ...options,
          })
        },
        remove(name: string, options: any) {
          request.cookies.delete({
            name,
            ...options,
          })
          response.cookies.delete({
            name,
            ...options,
          })
        },
      },
    }
  )

  // Refresh session
  await supabase.auth.getSession()

  // Protect dashboard, admin, and other protected routes
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.redirect(new URL('/sign-in', requestUrl))
  }

  // Check profile status for employee routes
  if (path.startsWith('/dashboard') || path.startsWith('/inventory') || path.startsWith('/attendance') || path.startsWith('/projects') || path.startsWith('/tasks') || path.startsWith('/settings')) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('status')
      .eq('id', user.id)
      .single()

    if (!profile || profile.status !== 'ACTIVE') {
      return NextResponse.redirect(new URL('/pending-approval', requestUrl))
    }
  }

  return response
}

export const config = {
  matcher: ['/dashboard/:path*', '/admin/:path*', '/inventory/:path*', '/attendance/:path*', '/projects/:path*', '/tasks/:path*', '/settings/:path*', '/protected/:path*'],
}
