import { NextResponse, type NextRequest } from 'next/server'
import { AD_COOKIE, AD_COOKIE_MAX_AGE, adCookieFromUrl } from '@/lib/ads-attribution'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Expose the current path to Server Components so the root layout can set
  // <html lang> per locale (/es -> "es", everything else -> "en").
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-pathname', pathname)

  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
    // Supabase SSR stores the session in a cookie named sb-<project-ref>-auth-token
    const hasSession = request.cookies.getAll().some(
      (c) => c.name.startsWith('sb-') && c.name.endsWith('-auth-token')
    )

    if (!hasSession) {
      const url = request.nextUrl.clone()
      url.pathname = '/admin/login'
      return NextResponse.redirect(url)
    }
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } })

  // Visitor arrived from a Google ad: remember it for the reservation form.
  const isSite = !pathname.startsWith('/admin') && !pathname.startsWith('/api')
  const adCookie = isSite ? adCookieFromUrl(request.nextUrl.searchParams) : null
  if (adCookie) {
    response.cookies.set(AD_COOKIE, adCookie, {
      maxAge: AD_COOKIE_MAX_AGE, path: '/', httpOnly: true, secure: true, sameSite: 'lax',
    })
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
}
