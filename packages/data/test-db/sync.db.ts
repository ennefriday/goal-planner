import { afterAll, describe } from 'vitest'
import { syncScenarios } from '../src/testing/scenarios'
import { closePools, realServer } from './real-server'

afterAll(closePools)

describe('sync, against the real SQL', () => syncScenarios(() => realServer))
