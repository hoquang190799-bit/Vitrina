/* Loads the app features and the credit balance in the browser,
 * and reloads the balance whenever the user signs in or out. */
export default defineNuxtPlugin(() => {
  const { loggedIn, refresh, loadStatus } = useAccount();
  loadStatus();
  watch(loggedIn, () => refresh(), { immediate: true });
});
