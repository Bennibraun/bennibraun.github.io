// Quiet background for reading pages: hexagons on an invisible honeycomb
// slowly glow teal and fade out again, a few at a time.
(function () {
	const canvas = document.getElementById('hex-glow');
	if (!canvas) return;
	const ctx = canvas.getContext('2d');

	const R = 20;                 // hexagon radius (center to corner), CSS pixels
	const W = Math.sqrt(3) * R;   // pointy-top hex width
	const ROW = 1.5 * R;          // vertical distance between rows
	const SPAWN_MS = 220;         // a new hexagon starts glowing this often
	const LIFE_MS = 6000;         // one glow: fade in, then fade out
	const PEAK = 0.2;             // brightest a hexagon gets (alpha)
	const MAX_ACTIVE = 36;
	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	let cols = 0, rows = 0;
	let active = [];              // { c, r, born }

	function resize() {
		const dpr = window.devicePixelRatio || 1;
		canvas.width = window.innerWidth * dpr;
		canvas.height = window.innerHeight * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		cols = Math.ceil(window.innerWidth / W) + 1;
		rows = Math.ceil(window.innerHeight / ROW) + 1;
		active = active.filter((h) => h.c < cols && h.r < rows);
	}

	function hexPath(cx, cy, radius) {
		ctx.beginPath();
		for (let k = 0; k < 6; k++) {
			const a = Math.PI / 180 * (60 * k - 30);
			const x = cx + radius * Math.cos(a), y = cy + radius * Math.sin(a);
			if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
		}
		ctx.closePath();
	}

	function draw(now) {
		ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
		for (const h of active) {
			const t = (now - h.born) / LIFE_MS;          // 0..1
			const a = PEAK * Math.sin(Math.PI * t);      // smooth rise and fall
			const cx = h.c * W + (h.r % 2 ? W / 2 : 0);
			const cy = h.r * ROW;
			hexPath(cx, cy, R - 2);
			ctx.fillStyle = `rgba(118, 199, 192, ${a.toFixed(3)})`;
			ctx.fill();
		}
	}

	let lastSpawn = 0;
	function frame(now) {
		active = active.filter((h) => now - h.born < LIFE_MS);
		if (now - lastSpawn > SPAWN_MS && active.length < MAX_ACTIVE) {
			active.push({ c: Math.floor(Math.random() * cols), r: Math.floor(Math.random() * rows), born: now });
			lastSpawn = now;
		}
		draw(now);
		requestAnimationFrame(frame);
	}

	let resizeTimer;
	window.addEventListener('resize', () => {
		clearTimeout(resizeTimer);
		resizeTimer = setTimeout(resize, 100);
	});

	resize();
	// With reduced motion the background simply stays empty
	if (!reduceMotion) requestAnimationFrame(frame);
})();
