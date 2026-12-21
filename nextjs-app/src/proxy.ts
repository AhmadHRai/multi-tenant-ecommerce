import { NextResponse, type NextRequest } from 'next/server';

import {
  ACCESS_TOKEN_COOKIE,
  GUEST_ID_COOKIE,
  PATHNAME_HEADER,
  REFRESH_TOKEN_COOKIE,
} from '@/shared/auth/cookie-names';
import {
  ACCESS_TOKEN_COOKIE_MAX_AGE,
  GUEST_ID_COOKIE_MAX_AGE,
  REFRESH_TOKEN_COOKIE_MAX_AGE,
  buildAuthCookieOptions,
} from '@/shared/auth/cookies';
import {
  evaluateProxyRequest,
  isAccessTokenUsable,
  shouldAttemptSilentRefresh,
  upsertCookieHeader,
} from '@/shared/auth/proxy-logic';
import { performSilentRefresh } from '@/shared/auth/refresh';

interface ResolvedProxyTokens {
  readonly effectiveAccessToken: string | null;
  readonly rotatedTokens: {
    readonly accessToken: string;
    readonly refreshToken: string;
  } | null;
  readonly clearAuthCookies: boolean;
}

async function resolveProxyTokens(
  request: NextRequest,
  requestHeaders: Headers
): Promise<ResolvedProxyTokens> {
  const existingAccessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const existingRefreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  if (
    existingRefreshToken &&
    shouldAttemptSilentRefresh({
      accessToken: existingAccessToken,
      hasRefreshToken: true,
    })
  ) {
    const refreshResult = await performSilentRefresh(
      existingRefreshToken,
      request.headers
    );
    if (refreshResult.status === 'ok') {
      requestHeaders.set(
        'cookie',
        upsertCookieHeader(request.headers.get('cookie'), {
          [ACCESS_TOKEN_COOKIE]: refreshResult.accessToken,
          [REFRESH_TOKEN_COOKIE]: refreshResult.refreshToken,
        })
      );
      return {
        effectiveAccessToken: refreshResult.accessToken,
        rotatedTokens: {
          accessToken: refreshResult.accessToken,
          refreshToken: refreshResult.refreshToken,
        },
        clearAuthCookies: false,
      };
    }

    if (refreshResult.status === 'invalid') {
      requestHeaders.set(
        'cookie',
        upsertCookieHeader(request.headers.get('cookie'), {
          [ACCESS_TOKEN_COOKIE]: null,
          [REFRESH_TOKEN_COOKIE]: null,
        })
      );
      return {
        effectiveAccessToken: null,
        rotatedTokens: null,
        clearAuthCookies: true,
      };
    }

    if (!isAccessTokenUsable(existingAccessToken)) {
      // On conflict or transient error, never forward an expired access_token to SSR;
      // keep refresh_token untouched so concurrent rotation or retry can succeed.
      requestHeaders.set(
        'cookie',
        upsertCookieHeader(request.headers.get('cookie'), {
          [ACCESS_TOKEN_COOKIE]: null,
        })
      );
      return {
        effectiveAccessToken: null,
        rotatedTokens: null,
        clearAuthCookies: false,
      };
    }
  } else if (
    existingAccessToken &&
    !isAccessTokenUsable(existingAccessToken)
  ) {
    requestHeaders.set(
      'cookie',
      upsertCookieHeader(request.headers.get('cookie'), {
        [ACCESS_TOKEN_COOKIE]: null,
      })
    );
    return {
      effectiveAccessToken: null,
      rotatedTokens: null,
      clearAuthCookies: true,
    };
  }

  return {
    effectiveAccessToken: existingAccessToken ?? null,
    rotatedTokens: null,
    clearAuthCookies: false,
  };
}

function applyProxyCookies(
  response: NextResponse,
  params: {
    readonly rotatedTokens: ResolvedProxyTokens['rotatedTokens'];
    readonly clearAuthCookies: boolean;
    readonly setGuestCookie: boolean;
    readonly cookieDomain: string | undefined;
  }
): void {
  const { rotatedTokens, clearAuthCookies, setGuestCookie, cookieDomain } =
    params;

  if (rotatedTokens) {
    response.cookies.set(
      ACCESS_TOKEN_COOKIE,
      rotatedTokens.accessToken,
      buildAuthCookieOptions({
        domain: cookieDomain,
        maxAge: ACCESS_TOKEN_COOKIE_MAX_AGE,
      })
    );
    response.cookies.set(
      REFRESH_TOKEN_COOKIE,
      rotatedTokens.refreshToken,
      buildAuthCookieOptions({
        domain: cookieDomain,
        maxAge: REFRESH_TOKEN_COOKIE_MAX_AGE,
      })
    );
  } else if (clearAuthCookies) {
    response.cookies.set(
      ACCESS_TOKEN_COOKIE,
      '',
      buildAuthCookieOptions({ domain: cookieDomain, maxAge: 0 })
    );
    response.cookies.set(
      REFRESH_TOKEN_COOKIE,
      '',
      buildAuthCookieOptions({ domain: cookieDomain, maxAge: 0 })
    );
  }

  if (setGuestCookie) {
    response.cookies.set(
      GUEST_ID_COOKIE,
      crypto.randomUUID(),
      buildAuthCookieOptions({
        domain: cookieDomain,
        maxAge: GUEST_ID_COOKIE_MAX_AGE,
      })
    );
  }
}

export default async function proxy(
  request: NextRequest
): Promise<NextResponse> {
  const hostHeader = request.headers.get('host') ?? '';
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN;

  const requestHeaders = new Headers(request.headers);
  const { effectiveAccessToken, rotatedTokens, clearAuthCookies } =
    await resolveProxyTokens(request, requestHeaders);

  const decision = evaluateProxyRequest({
    hostHeader,
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    hasAccessToken: Boolean(effectiveAccessToken),
    hasGuestId: request.cookies.has(GUEST_ID_COOKIE),
    rootDomain,
  });

  requestHeaders.set(
    PATHNAME_HEADER,
    `${request.nextUrl.pathname}${request.nextUrl.search}`
  );

  let response: NextResponse;

  if (decision.action === 'redirect') {
    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = decision.pathname;
    targetUrl.search = '';
    if (decision.searchParams) {
      for (const [key, value] of Object.entries(decision.searchParams)) {
        targetUrl.searchParams.set(key, value);
      }
    }
    response = NextResponse.redirect(targetUrl);
  } else if (decision.action === 'rewrite') {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = decision.pathname;
    response = NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    });
  } else {
    response = NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  applyProxyCookies(response, {
    rotatedTokens,
    clearAuthCookies,
    setGuestCookie: decision.setGuestCookie,
    cookieDomain: decision.cookieDomain,
  });

  return response;
}

export const config = {
  matcher: [
    '/((?!api(?:/|$)|_next/static(?:/|$)|_next/image(?:/|$)|favicon\\.ico$|static(?:/|$)).*)',
  ],
};
