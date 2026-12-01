/* What a logged-in user looks like in nuxt-auth-utils
 * (useUserSession() in the browser, getUserSession(event) on the server). */
declare module '#auth-utils' {
  interface User {
    email: string;
    name: string;
    picture?: string;
    provider: 'google' | 'email';
  }
}

export {};
