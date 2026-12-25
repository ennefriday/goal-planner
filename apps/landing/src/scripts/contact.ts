import { byId } from './dom'

const SAYS = {
  sending: 'Sending…',
  sent: 'Sent. Thank you, we’ll write back.',
  failed: 'That didn’t go through. Your message is still here, so try again in a moment.',
  offline: 'You’re offline. Your message is still here, so send it when you’re back.',
}

/** What Web3Forms answers. `success` is only true when the message was taken. */
async function send(form: HTMLFormElement): Promise<boolean> {
  const answer = await fetch(form.action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(Object.fromEntries(new FormData(form))),
    signal: AbortSignal.timeout(20_000),
  })
  return answer.ok && (await answer.json()).success === true
}

/** The contact form is only in the page when there is somewhere to send it. */
export function startContact() {
  const form = document.getElementById('contact')
  if (!(form instanceof HTMLFormElement)) return
  const status = byId('contact-status')
  const button = form.querySelector('button')
  const say = (state: keyof typeof SAYS) => {
    status.textContent = SAYS[state]
    form.dataset.state = state
    if (button) button.setAttribute('aria-disabled', String(state === 'sending'))
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (form.dataset.state === 'sending') return
    if (!navigator.onLine) return say('offline')
    say('sending')
    const sent = await send(form).catch(() => false)
    say(sent ? 'sent' : navigator.onLine ? 'failed' : 'offline')
    if (sent) form.reset()
  })
}
