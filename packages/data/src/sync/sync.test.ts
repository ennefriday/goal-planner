import { describe } from 'vitest'
import { fakeServer } from '../testing/harness'
import { syncScenarios } from '../testing/scenarios'

describe('sync, against a copy of the server rules', () => syncScenarios(fakeServer))
