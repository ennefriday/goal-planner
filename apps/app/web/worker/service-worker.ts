/**
 * Lets the web version open without a connection, and shows what the server pushes. Only the files of the app are kept,
 * never anything about a person.
 *
 * One version of the app is in one cache. A new version is fetched whole, next to the one in use. It is used from the
 * next time the app is opened, when nothing of the old one is on the screen any more. So a page never gets files of two
 * versions, and never has to reload.
 *
 * Browsers have their own way of making a new service worker wait. It isn't used, because an iPhone ends an app without
 * telling it, and a worker that only ever waits may then never get its turn.
 */
import { keepFiles } from './files'
import { showPushes } from './push'

declare const self: ServiceWorkerGlobalScope

keepFiles(self)
showPushes(self)
