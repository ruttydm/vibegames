/** Before any page mounts: a reloaded phone should know at once that it belongs to a game night. */
export default defineNuxtPlugin(() => {
  useNight().wake()
})
