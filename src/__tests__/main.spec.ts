import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ModuleConfig, ModuleSecrets } from '../config.js'
import ModuleInstance from '../main.js'
import { endpoints } from '../schemas/index.js'
import { FakeEye } from './fakeEye.js'
import { responses } from './responses.js'

/** What InstanceBase needs from the host, with everything it forwards to Companion mocked */
function createContext() {
	return {
		id: 'test-instance',
		_isInstanceContext: true as const,
		label: 'test',
		upgradeScripts: [],
		saveConfig: vi.fn(),
		updateStatus: vi.fn(),
		oscSend: vi.fn(),
		recordAction: vi.fn(),
		setActionDefinitions: vi.fn(),
		subscribeActions: vi.fn(),
		unsubscribeActions: vi.fn(),
		setFeedbackDefinitions: vi.fn(),
		unsubscribeFeedbacks: vi.fn(),
		checkFeedbacks: vi.fn(),
		checkAllFeedbacks: vi.fn(),
		checkFeedbacksById: vi.fn(),
		setPresetDefinitions: vi.fn(),
		setCompositeElementDefinitions: vi.fn(),
		setVariableDefinitions: vi.fn(),
		setVariableValues: vi.fn(),
		getVariableValue: vi.fn(),
		sharedUdpSocketHandlers: new Map(),
		sharedUdpSocketJoin: vi.fn(),
		sharedUdpSocketLeave: vi.fn(),
		sharedUdpSocketSend: vi.fn(),
	}
}

/** Each polled endpoint's request, as the fake records it. */
const polledRequests = Object.keys(responses).map((name) => {
	const { method, path } = endpoints[name as keyof typeof responses]
	return `${method} ${path}`
})

/** The dropdown choices the polled lists in `responses` give. */
const expectedChoices = {
	modes: [
		{ id: 1, label: 'EYE-MDL - Clock' },
		{ id: 2, label: 'Mode 2' },
	],
	groups: [{ id: 3, label: 'Foyer' }],
	messages: [{ id: 5, label: 'Doors open' }],
}

/** The variable values the polled status and jobs in `responses` give. */
const expectedValues = {
	id: 'Node 1',
	status: 'Ok',
	ingester_jobs: JSON.parse(responses.getIngesterJobs) as unknown,
	ingester_jobs_summary: { Started: 1, Stopped: 1 },
}

const secrets: ModuleSecrets = { xapikey: '' }

let fake: FakeEye
const instances: ModuleInstance[] = []

beforeEach(async () => {
	fake = new FakeEye()
	await fake.listen()
})

afterEach(async () => {
	for (const instance of instances.splice(0)) await instance.destroy()
	await fake.close()
})

function createInstance() {
	const context = createContext()
	const instance = new ModuleInstance(context)
	const log = vi.spyOn(instance, 'log').mockImplementation(() => {})
	instances.push(instance)
	return { instance, context, log }
}

/** An interval long enough that only the poll on connecting runs, unless a test says otherwise. */
function config(overrides: Partial<ModuleConfig> = {}): ModuleConfig {
	return { host: fake.host, protocol: 'http', apikey: false, allowInsecure: false, interval: 3600, ...overrides }
}

/** The choices the definitions are built from, as the module now has them. */
function choices(instance: ModuleInstance) {
	return {
		modes: instance.getModeChoices(),
		groups: instance.getGroupChoices(),
		messages: instance.getMessageChoices(),
	}
}

/** Every value sent so far, later calls overriding earlier ones, as Companion would hold them. */
function sentValues(context: ReturnType<typeof createContext>): Record<string, unknown> {
	return Object.assign({}, ...context.setVariableValues.mock.calls.map(([values]) => values as object)) as Record<
		string,
		unknown
	>
}

describe('poll', () => {
	it('requests each polled endpoint once, and takes the choices and variables from them', async () => {
		const { instance, context } = createInstance()
		await instance.init(config(), true, secrets)

		await vi.waitFor(() => expect(choices(instance)).toEqual(expectedChoices))
		expect(sentValues(context)).toEqual(expectedValues)
		expect([...fake.requests].sort()).toEqual([...polledRequests].sort())
	})
})

describe('a config change', () => {
	it('polls at once, even while the old config still has a poll in flight', async () => {
		let release = (): void => {}
		const held = new Promise<void>((resolve) => (release = resolve))
		let first = true
		fake.replies.set('GET /api/mode', async () => {
			if (first) {
				first = false
				await held
			}
			return { body: responses.getModes }
		})

		const { instance, context } = createInstance()
		await instance.init(config(), true, secrets)
		// The queue sends one request at a time, so the rest of the poll waits behind this one
		await vi.waitFor(() => expect(fake.requests).toEqual(['GET /api/mode']))

		void instance.configUpdated(config(), secrets)

		// The interval is an hour, so only the poll on the config change can fill these in time
		await vi.waitFor(() => expect(choices(instance)).toEqual(expectedChoices))
		expect(sentValues(context)).toEqual(expectedValues)
		release()
	})
})
