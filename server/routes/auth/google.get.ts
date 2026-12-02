/* GET /auth/google: "Continuar con Google"
 * 1st visit → redirect to Google. Google redirects back here → we create
 * the login cookie and send the user to the studio (or ?redirect=...).
 * Google Cloud redirect URI: http(s)://<your-domain>/auth/google */
import { db } from '../../utils/store';

export default defineOAuthGoogleEventHandler({
  config: {
    scope: ['openid', 'email', 'profile'],
    authorizationParams: { prompt: 'select_account' },
  },
  async onSuccess(event, { user }) {
    if (!user?.email || user.email_verified === false) return sendRedirect(event, '/login?error=unverified');

    const profile = {
      email: String(user.email).toLowerCase(),
      name: String(user.name || user.given_name || String(user.email).split('@')[0]),
      picture: user.picture,
      provider: 'google' as const,
    };
    await setUserSession(event, { user: profile, loggedInAt: new Date().toISOString() });
    // Creates the account (with its free generation) on first login; updates name/photo/last login after.
    await db(event).upsertProfile(profile);

    // Google proved this person owns the email. Passwords are not email-verified yet, so remove any
    // password set on this address: whoever registered it with a password may not be the real owner.
    const creds = await db(event).getCredentials(profile.email);
    if (creds?.passwordHash) {
      await db(event).updateCredentials(profile.email, { passwordHash: null, failedLogins: 0, lockedUntil: null });
      console.info(`[auth/google] removed unverified password for ${profile.email}`);
    }

    const redirectTo = getCookie(event, 'login_redirect');
    deleteCookie(event, 'login_redirect');
    return sendRedirect(event, redirectTo?.startsWith('/') && !redirectTo.startsWith('//') ? redirectTo : '/studio');
  },
  onError(event, error) {
    console.error('[auth/google]', error);
    return sendRedirect(event, '/login?error=google');
  },
});
