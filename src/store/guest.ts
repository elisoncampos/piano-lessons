// Preserve the existing browser keys exactly. Once signed in, the account
// coordinator owns persistence and the guest copy stays untouched.
let guest = true
export function setGuestMode(enabled: boolean) {
  guest = enabled
}
export const guestStorage = {
  getItem: (name: string) => (guest ? localStorage.getItem(name) : null),
  setItem(name: string, value: string) {
    if (guest) localStorage.setItem(name, value)
  },
  removeItem(name: string) {
    if (guest) localStorage.removeItem(name)
  },
}
