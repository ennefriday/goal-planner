import { crash, eventIn, isOpen, open, PRIVATE, question, say, service } from '../crashes/open'
import { signIn, welcomed } from '../signed-in'
import { fromHomeScreen } from './phones'
import { expect, test } from './site'

test('on an iPhone a report goes out, and the security policy lets it', async ({
  page,
  server,
}) => {
  const got = await service(page)
  await fromHomeScreen(page)
  const me = server.auth.addUser('me@example.com', 'secret words')
  welcomed(server, me)
  await signIn(page, server, me)
  await open(page, server, me)
  await crash(page, { name: 'TypeError' })
  await page.reload()
  await isOpen(page)
  await expect(question(page)).toBeVisible()
  await say(page, 'Send')
  await expect.poll(() => got.length).toBe(1)
  expect(eventIn(got[0]).contexts).toMatchObject({
    device: { model: 'iPhone' },
    os: { name: 'iOS' },
    browser: { name: 'Safari' },
  })
  for (const word of PRIVATE) expect(got[0]?.postData()).not.toContain(word)
})
