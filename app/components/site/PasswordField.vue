<script setup lang="ts">
import { LONGEST_PASSWORD } from '~/utils/accounts'

/** A password you can look at while you type. */
const password = defineModel<string>({ required: true })
defineProps<{ label: string; /** Choosing one, so the browser can think one up and save it */ fresh?: boolean; hint?: string; problem?: string; autofocus?: boolean }>()
const shown = ref(false)
const id = useId()
</script>

<template>
  <div class="secret">
    <label :for="id">{{ label }}</label>
    <div class="line">
      <input
        :id="id" v-model="password" class="text-field" :type="shown ? 'text' : 'password'" :name="fresh ? 'new-password' : 'password'" :autocomplete="fresh ? 'new-password' : 'current-password'" :maxlength="LONGEST_PASSWORD" :autofocus="autofocus"
        autocapitalize="none" autocorrect="off" spellcheck="false" required :aria-invalid="!!problem" :aria-describedby="hint || problem ? id + '-hint' : undefined"
      >
      <button type="button" :aria-label="shown ? 'Hide the password' : 'Show the password'" :aria-pressed="shown" @click="shown = !shown"><Icon :name="shown ? 'mdi:eye-off' : 'mdi:eye'" /></button>
    </div>
    <p v-if="hint || problem" :id="id + '-hint'" :class="{ problem }" :role="problem ? 'alert' : undefined">{{ problem || hint }}</p>
  </div>
</template>

<style scoped>
label {
  display: block;
  margin-bottom: 6px;
  font-weight: 700;
}
.line {
  position: relative;
}
.text-field {
  padding-right: 56px;
}
button {
  position: absolute;
  top: 4px;
  right: 6px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 24px;
  color: var(--field-on);
}
p {
  margin-top: 7px;
  font-size: 16px;
  line-height: 1.35;
}
.problem {
  font-weight: 700;
  color: var(--warn);
}
</style>
