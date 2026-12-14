// Tool definitions shared by the in-page WebMCP bridge, the postMessage bridge
// (for hosts like three.ws) and, in spirit, the Node MCP server: one vocabulary
// for agents whether the sim runs in a tab or headless.
export function makeTools(getSim) {
	const text = (v) => ({ content: [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v, null, 2) }] });
	const truckId = (sim, id) => id || sim.playerTruckId;
	return [
		{
			name: 'forklift_state',
			description:
				'Current simulator state: trucks (speed, fork height, tilt, load, capacity, stability, fuel), operator, docks, trailers, LPG, score, violations, shift objectives and interactions in reach.',
			inputSchema: { type: 'object', properties: {} },
			execute: async () => text(getSim().snapshot({ pallets: false })),
		},
		{
			name: 'forklift_controls',
			description: 'Set continuous truck controls (0..1 pedals, -1..1 levers/steer). Held until changed. steerMode "absolute" makes steer a wheel position.',
			inputSchema: {
				type: 'object',
				properties: {
					truck: { type: 'string' },
					accelerator: { type: 'number', minimum: 0, maximum: 1 },
					brake: { type: 'number', minimum: 0, maximum: 1 },
					inching: { type: 'number', minimum: 0, maximum: 1 },
					steer: { type: 'number', minimum: -1, maximum: 1 },
					steerMode: { type: 'string', enum: ['rate', 'absolute'] },
					lift: { type: 'number', minimum: -1, maximum: 1 },
					tilt: { type: 'number', minimum: -1, maximum: 1 },
					sideShift: { type: 'number', minimum: -1, maximum: 1 },
					horn: { type: 'boolean' },
				},
			},
			execute: async (a) => {
				const sim = getSim();
				const { truck, ...rest } = a || {};
				sim.setControls(truckId(sim, truck), rest);
				return text({ ok: true });
			},
		},
		{
			name: 'forklift_command',
			description: 'Discrete action: key (position off|on|start), direction (F|N|R), parking-brake, seatbelt, lights, mount, dismount, interact (id from forklift_state.interactables).',
			inputSchema: {
				type: 'object',
				required: ['name'],
				properties: {
					name: { type: 'string', enum: ['key', 'direction', 'parking-brake', 'seatbelt', 'lights', 'mount', 'dismount', 'interact'] },
					position: { type: 'string', enum: ['off', 'on', 'start'] },
					direction: { type: 'string', enum: ['F', 'N', 'R'] },
					on: { type: 'boolean' },
					id: { type: 'string' },
					truck: { type: 'string' },
				},
			},
			execute: async (a) => {
				const { name, ...args } = a;
				return text(getSim().command(name, args));
			},
		},
		{
			name: 'forklift_walk',
			description: 'Walk the operator on foot: forward/strafe in -1..1, yaw in radians (0 = +X, east). Held until changed.',
			inputSchema: { type: 'object', properties: { forward: { type: 'number' }, strafe: { type: 'number' }, run: { type: 'boolean' }, yaw: { type: 'number' } } },
			execute: async (a) => {
				const sim = getSim();
				if (typeof a.yaw === 'number') sim.setLook(a.yaw, 0);
				sim.setWalk({ forward: a.forward || 0, strafe: a.strafe || 0, run: !!a.run });
				return text({ ok: true });
			},
		},
	];
}
