/* Pages with `definePageMeta({ middleware: 'auth' })` require login. */
export default defineNuxtRouteMiddleware((to) => {
  const { loggedIn } = useUserSession();
  if (!loggedIn.value) return navigateTo({ path: '/login', query: { redirect: to.fullPath } });
});
