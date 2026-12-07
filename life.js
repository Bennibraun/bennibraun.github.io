// Conway's Game of Life background: a few scattered clusters on load, cursor draws live cells.
// Newborn cells flash bright and settle to teal as they age; dead cells leave fading trails.
(function () {
	const canvas = document.getElementById('game-of-life');
	const ctx = canvas.getContext('2d');

	const CELL = 10;             // cell size in CSS pixels
	const STEP_MS = 100;         // time between generations
	const CLUSTER_AREA = 160000; // one starting cluster per this many square CSS pixels
	const CLUSTER_RADIUS = [3, 7]; // cluster radius range, in cells
	const CLUSTER_DENSITY = 0.45; // fraction of cells alive inside a cluster
	const TRAIL_HALF_LIFE = 80;  // ms for a dead cell's glow to halve
	const LEVELS = 16;           // brightness buckets (one fillStyle per bucket)
	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	// Color ramp from faint trail -> mature teal -> newborn mint
	const RAMP = [
		[0.00, [6, 30, 32]],
		[0.45, [26, 110, 104]],
		[0.70, [43, 155, 145]],
		[1.00, [170, 255, 236]],
	];
	function rampColor(t) {
		for (let i = 1; i < RAMP.length; i++) {
			if (t <= RAMP[i][0]) {
				const [t0, c0] = RAMP[i - 1], [t1, c1] = RAMP[i];
				const f = (t - t0) / (t1 - t0);
				const c = c0.map((v, k) => Math.round(v + (c1[k] - v) * f));
				return `rgb(${c[0]},${c[1]},${c[2]})`;
			}
		}
		return 'rgb(170,255,236)';
	}
	const PALETTE = Array.from({ length: LEVELS }, (_, i) => rampColor((i + 1) / LEVELS));

	let cols = 0, rows = 0;
	let grid = new Uint8Array(0);   // 1 = alive
	let next = new Uint8Array(0);
	let age = new Uint16Array(0);   // generations a cell has survived
	let heat = new Float32Array(0); // displayed brightness, 0..1

	function resize() {
		const dpr = window.devicePixelRatio || 1;
		canvas.width = window.innerWidth * dpr;
		canvas.height = window.innerHeight * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

		const newCols = Math.ceil(window.innerWidth / CELL);
		const newRows = Math.ceil(window.innerHeight / CELL);
		const n = newCols * newRows;
		const g = new Uint8Array(n), a = new Uint16Array(n), h = new Float32Array(n);
		for (let x = 0; x < newCols; x++) {
			for (let y = 0; y < newRows; y++) {
				const i = x * newRows + y;
				if (x < cols && y < rows) {
					// Keep existing cells
					const j = x * rows + y;
					g[i] = grid[j]; a[i] = age[j]; h[i] = heat[j];
				}
			}
		}
		const oldCols = cols, oldRows = rows;
		cols = newCols; rows = newRows;
		grid = g; age = a; heat = h;
		next = new Uint8Array(n);
		seedClusters(oldCols, oldRows);
	}

	// Scatter a few round blobs of live cells over the area not covered by the old
	// grid (the whole screen on first load), so the page starts calm, not as noise.
	function seedClusters(oldCols, oldRows) {
		const newCells = cols * rows - Math.min(cols, oldCols) * Math.min(rows, oldRows);
		const count = Math.round(newCells * CELL * CELL / CLUSTER_AREA);
		for (let k = 0, tries = 0; k < count && tries < count * 50; tries++) {
			const cx = Math.floor(Math.random() * cols), cy = Math.floor(Math.random() * rows);
			if (cx < oldCols && cy < oldRows) continue;   // keep clusters in the new area
			k++;
			const r = CLUSTER_RADIUS[0] + Math.random() * (CLUSTER_RADIUS[1] - CLUSTER_RADIUS[0]);
			for (let dx = -Math.ceil(r); dx <= r; dx++) {
				for (let dy = -Math.ceil(r); dy <= r; dy++) {
					const x = cx + dx, y = cy + dy;
					if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
					// denser in the middle, thinning toward the edge
					const d = Math.hypot(dx, dy) / r;
					if (d > 1 || Math.random() > CLUSTER_DENSITY * (1.3 - d)) continue;
					const i = x * rows + y;
					grid[i] = 1; age[i] = 10; heat[i] = 0;   // heat 0: fade in rather than flash
				}
			}
		}
	}

	// One generation on a wrapping (toroidal) grid
	function step() {
		for (let x = 0; x < cols; x++) {
			const xl = ((x - 1 + cols) % cols) * rows;
			const xc = x * rows;
			const xr = ((x + 1) % cols) * rows;
			for (let y = 0; y < rows; y++) {
				const yu = (y - 1 + rows) % rows;
				const yd = (y + 1) % rows;
				const n =
					grid[xl + yu] + grid[xl + y] + grid[xl + yd] +
					grid[xc + yu] + grid[xc + yd] +
					grid[xr + yu] + grid[xr + y] + grid[xr + yd];
				const i = xc + y;
				const alive = grid[i];
				const lives = (n === 3 || (alive && n === 2)) ? 1 : 0;
				next[i] = lives;
				if (lives) age[i] = alive ? Math.min(age[i] + 1, 1000) : 0;
			}
		}
		[grid, next] = [next, grid];
	}

	// Ease each cell's brightness toward its target; dead cells decay into trails
	function updateHeat(dt) {
		const decay = Math.pow(0.5, dt / TRAIL_HALF_LIFE);
		const ease = Math.min(1, dt / 60);
		for (let i = 0; i < heat.length; i++) {
			if (grid[i]) {
				const target = 0.55 + 0.45 * Math.exp(-age[i] / 3);
				heat[i] += (target - heat[i]) * ease;
			} else if (heat[i] > 0) {
				heat[i] = heat[i] * decay;
				if (heat[i] < 0.03) heat[i] = 0;
			}
		}
	}

	const buckets = Array.from({ length: LEVELS }, () => []);
	function render() {
		for (const b of buckets) b.length = 0;
		for (let i = 0; i < heat.length; i++) {
			const h = heat[i];
			if (h > 0) buckets[Math.min(LEVELS - 1, Math.floor(h * LEVELS))].push(i);
		}
		ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
		const size = CELL - 1.5;
		for (let l = 0; l < LEVELS; l++) {
			const b = buckets[l];
			if (!b.length) continue;
			ctx.fillStyle = PALETTE[l];
			ctx.beginPath();
			for (const i of b) {
				const x = Math.floor(i / rows) * CELL, y = (i % rows) * CELL;
				if (ctx.roundRect) ctx.roundRect(x, y, size, size, 2.5);
				else ctx.rect(x, y, size, size);
			}
			ctx.fill();
		}
	}

	// Bring the cell under the cursor (and a few random neighbors) to life at full brightness
	function paint(px, py) {
		const cx = Math.floor(px / CELL);
		const cy = Math.floor(py / CELL);
		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				if ((dx || dy) && Math.random() < 0.6) continue;
				const x = cx + dx, y = cy + dy;
				if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
				const i = x * rows + y;
				grid[i] = 1; age[i] = 0; heat[i] = 1;
			}
		}
	}

	// Listen on window so drawing works over page content too
	let last = null;
	window.addEventListener('pointermove', (e) => {
		const p = { x: e.clientX, y: e.clientY };
		if (last) {
			// Fill in the path between events so fast movements draw a continuous trail
			const dist = Math.hypot(p.x - last.x, p.y - last.y);
			const steps = Math.max(1, Math.ceil(dist / (CELL / 2)));
			for (let i = 1; i <= steps; i++) {
				paint(last.x + (p.x - last.x) * i / steps, last.y + (p.y - last.y) * i / steps);
			}
		} else {
			paint(p.x, p.y);
		}
		last = p;
	}, { passive: true });
	document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) last = null; });
	window.addEventListener('blur', () => { last = null; });

	let resizeTimer;
	window.addEventListener('resize', () => {
		clearTimeout(resizeTimer);
		resizeTimer = setTimeout(resize, 100);
	});

	resize();
	let lastStep = performance.now();
	let lastFrame = lastStep;
	function frame(now) {
		const dt = Math.min(100, now - lastFrame);
		lastFrame = now;
		if (!reduceMotion && now - lastStep >= STEP_MS) {
			step();
			lastStep = now;
		}
		updateHeat(dt);
		render();
		requestAnimationFrame(frame);
	}
	requestAnimationFrame(frame);
})();
