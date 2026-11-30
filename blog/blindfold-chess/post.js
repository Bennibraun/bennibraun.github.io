// Step-through chess boards and two charts for the blindfold chess post.
// Boards read their positions from games.json; each frame is
// [board (64 chars, a8..h1), label, from, to, illegal (0/1), note].
(function () {
	'use strict';

	const SVG = 'http://www.w3.org/2000/svg';
	const TEAL = '#76c7c0';
	const RED = '#ff6b6b';
	const TEXT = '#e0e0e0';
	const MUTED = '#9aa8a6';
	const GRID = 'rgba(255, 255, 255, 0.10)';
	const GREY = '#5f6b69';

	function el(tag, attrs, parent) {
		const node = document.createElementNS(SVG, tag);
		for (const k in attrs) node.setAttribute(k, attrs[k]);
		if (parent) parent.appendChild(node);
		return node;
	}

	function text(parent, x, y, str, attrs) {
		const t = el('text', Object.assign({ x: x, y: y, fill: TEXT, 'font-size': 12 }, attrs || {}), parent);
		t.textContent = str;
		return t;
	}

	// ---------- Chess boards ----------

	const S = 40;          // square size
	const M = 18;          // margin for coordinates
	const FILES = 'abcdefgh';
	const PIECES = 'KQRBNPkqrbnp';
	const GLYPHS = '♚♛♜♝♞♟♚♛♜♝♞♟';

	const sqX = (name) => M + FILES.indexOf(name[0]) * S;
	const sqY = (name) => (8 - Number(name[1])) * S;

	function drawBoard(svg, frame) {
		const [board, , from, to, bad] = frame;
		svg.textContent = '';
		for (let k = 0; k < 64; k++) {
			const f = k % 8, r = 7 - Math.floor(k / 8);
			const name = FILES[f] + (r + 1);
			const x = M + f * S, y = Math.floor(k / 8) * S;
			el('rect', { x: x, y: y, width: S, height: S, fill: (f + r) % 2 === 0 ? '#b7b2a5' : '#ece9e1' }, svg);
			if (!bad && (name === from || name === to)) {
				el('rect', { x: x, y: y, width: S, height: S, fill: TEAL, 'fill-opacity': 0.55 }, svg);
			}
			if (bad && name === to) {
				el('rect', { x: x + 1.5, y: y + 1.5, width: S - 3, height: S - 3, fill: RED, 'fill-opacity': 0.3, stroke: '#d94848', 'stroke-width': 3 }, svg);
			}
			const p = PIECES.indexOf(board[k]);
			if (p >= 0) {
				const white = p < 6;
				text(svg, x + S / 2, y + S / 2 + 11, GLYPHS[p] + '︎', {
					'text-anchor': 'middle', 'font-size': 32, 'font-family': 'serif',
					fill: white ? '#ffffff' : '#1f1f1f', stroke: white ? '#1f1f1f' : 'none',
					'stroke-width': 1.6, 'paint-order': 'stroke',
				});
			}
		}
		el('rect', { x: M, y: 0, width: 8 * S, height: 8 * S, fill: 'none', stroke: MUTED, 'stroke-width': 1 }, svg);
		for (let i = 0; i < 8; i++) {
			text(svg, M + i * S + S / 2, 8 * S + 14, FILES[i], { 'text-anchor': 'middle', 'font-size': 11, fill: MUTED });
			text(svg, M / 2, i * S + S / 2 + 4, String(8 - i), { 'text-anchor': 'middle', 'font-size': 11, fill: MUTED });
		}
		// Arrow for an illegal move, from the square the piece came from (or was believed to be on)
		if (bad && from && to) {
			const ax = sqX(from) + S / 2, ay = sqY(from) + S / 2;
			const bx = sqX(to) + S / 2, by = sqY(to) + S / 2;
			const t = Math.atan2(by - ay, bx - ax);
			const hx = bx - Math.cos(t) * 15, hy = by - Math.sin(t) * 15;
			const qx = Math.sin(t) * 10, qy = Math.cos(t) * 10;
			const g = el('g', { opacity: 0.9 }, svg);
			el('line', { x1: ax, y1: ay, x2: hx, y2: hy, stroke: '#e04848', 'stroke-width': 7, 'stroke-linecap': 'round' }, g);
			el('polygon', { points: `${bx},${by} ${hx + qx},${hy - qy} ${hx - qx},${hy + qy}`, fill: '#e04848' }, g);
		}
	}

	function mountBoard(root, game) {
		const frames = game.frames;
		let i = game.start;

		root.innerHTML = `
			<p class="figure-title"></p>
			<p class="figure-sub"></p>
			<div class="chess">
				<div class="chess-board"><svg viewBox="0 0 ${M + 8 * S + 2} ${8 * S + 20}" role="img"></svg></div>
				<div class="chess-panel">
					<div class="chess-move" aria-live="polite"></div>
					<div class="chess-pos"></div>
					<div class="chess-note"></div>
					<div class="chess-controls">
						<button type="button" class="pill-button" data-go="start" aria-label="First position" title="First position">&laquo;</button>
						<button type="button" class="pill-button" data-go="back">&#9664; Back</button>
						<button type="button" class="pill-button" data-go="next">Next &#9654;</button>
						<button type="button" class="pill-button" data-go="end" aria-label="Last position" title="Last position">&raquo;</button>
					</div>
					<div class="chess-legend"><span class="legend-last">last move</span><span class="legend-illegal">illegal move</span></div>
				</div>
			</div>`;
		root.querySelector('.figure-title').textContent = game.title;
		root.querySelector('.figure-sub').textContent = game.sub;
		const svg = root.querySelector('svg');
		svg.setAttribute('aria-label', game.title);
		const move = root.querySelector('.chess-move');
		const pos = root.querySelector('.chess-pos');
		const note = root.querySelector('.chess-note');
		const buttons = root.querySelectorAll('[data-go]');

		function show() {
			const f = frames[i];
			drawBoard(svg, f);
			move.textContent = f[1];
			move.classList.toggle('illegal', f[4] === 1);
			pos.textContent = `Position ${i} of ${frames.length - 1}`;
			note.textContent = f[5];
			buttons.forEach((b) => {
				const go = b.dataset.go;
				b.disabled = (go === 'start' || go === 'back') ? i === 0 : i === frames.length - 1;
			});
		}

		root.addEventListener('click', (e) => {
			const go = e.target.closest('[data-go]');
			if (!go) return;
			const n = frames.length - 1;
			i = { start: 0, back: Math.max(0, i - 1), next: Math.min(n, i + 1), end: n }[go.dataset.go];
			show();
		});
		show();
	}

	// ---------- Charts ----------

	const LADDER = [
		{ model: 'GPT-6.1 Terra', setting: 'thinking off', elo: 1915, lo: 1780, hi: 2050, games: 29, hl: true },
		{ model: 'Gemini 4 Neon', setting: 'low, ~590 tokens/move', elo: 1900, lo: 1610, hi: 2230, games: 7 },
		{ model: 'GPT-6.2 Astra', setting: 'low, ~9 tokens/move', elo: 1825, lo: 1635, hi: 2015, games: 15 },
		{ model: 'GPT-6.1 Terra', setting: 'low, ~12 tokens/move', elo: 1735, lo: 1475, hi: 2010, games: 8 },
		{ model: 'Claude Opus 5.5', setting: 'low, ~365 tokens/move', elo: 1620, lo: 1350, hi: 1940, games: 7 },
		{ model: 'GPT-6.2 Sol', setting: 'low, ~26 tokens/move', elo: 1525, lo: 1390, hi: 1660, games: 27 },
		{ model: 'Gemini 4 Carbon', setting: 'low, ~44 tokens/move', elo: 1340, lo: 1110, hi: 1545, games: 12 },
		{ model: 'Claude Fable 5.2', setting: 'low, ~415 tokens/move', elo: 1320, lo: 925, hi: 1715, games: 3 },
	];

	function ladderChart(root) {
		const W = 760, left = 250, w = 440, lo0 = 900, hi0 = 2300, y0 = 40, rh = 42;
		const x = (v) => left + (v - lo0) / (hi0 - lo0) * w;
		const bottom = y0 + LADDER.length * rh;
		const svg = el('svg', { viewBox: `0 0 ${W} ${bottom + 30}`, role: 'img', 'aria-label': 'Blindfold Elo ratings with 95% ranges' }, root);
		[1000, 1400, 1800, 2200].forEach((t) => {
			el('line', { x1: x(t), x2: x(t), y1: y0, y2: bottom, stroke: GRID }, svg);
			text(svg, x(t), bottom + 18, String(t), { 'text-anchor': 'middle', fill: MUTED });
		});
		el('line', { x1: x(1320), x2: x(1320), y1: y0 - 6, y2: bottom, stroke: MUTED, 'stroke-dasharray': '4 3' }, svg);
		text(svg, x(1320) + 5, y0 - 10, 'Stockfish floor: 1320', { fill: MUTED });
		LADDER.forEach((r, i) => {
			const y = y0 + i * rh + 20;
			const c = r.hl ? TEAL : GREY;
			text(svg, 0, y - 2, r.model, { fill: r.hl ? '#fff' : TEXT, 'font-weight': r.hl ? 700 : 400, 'font-size': 13 });
			text(svg, 0, y + 13, r.setting, { fill: MUTED, 'font-size': 11 });
			const g = el('g', {}, svg);
			el('title', {}, g).textContent = `${r.model} (${r.setting}): ${r.elo}, 95% range ${r.lo}–${r.hi}, ${r.games} games`;
			el('line', { x1: x(r.lo), x2: x(r.hi), y1: y, y2: y, stroke: c, 'stroke-width': 2.5 }, g);
			el('circle', { cx: x(r.elo), cy: y, r: 6, fill: c }, g);
			text(svg, x(r.hi) + 8, y + 4, String(r.elo), { fill: r.hl ? '#fff' : MUTED, 'font-weight': r.hl ? 700 : 400, 'font-size': 13 });
		});
	}

	const MOVES = [
		['GPT-6.2 Astra', 'low', 40, 1], ['Gemini 4 Neon', 'low', 39, 1], ['GPT-6.1 Terra', 'off', 38, 1],
		['GPT-6.1 Terra', 'low', 34.5, 1], ['GPT-6.2 Sol', 'low', 30, 1], ['GPT-4.1', 'no mode', 26, 0],
		['GPT-6 Luna', 'off', 23.5, 0], ['Claude Fable 5.2', 'low', 22, 0], ['GPT-6 Sol', 'off', 20, 0],
		['Hy4', 'off', 18, 0], ['Kimi K3.1 Pro', 'off', 16.5, 0], ['Qwen4 Max', 'off', 16, 0],
		['Claude Opus 5.5', 'low', 16, 0], ['Gemini 4 Carbon', 'low', 16, 0], ['Grok 4.7', 'low', 14.5, 0],
		['GPT-4o', 'no mode', 14, 0], ['GPT-4o-mini', 'no mode', 13.5, 0], ['Qwen3 235B', 'no mode', 12, 0],
		['GPT-3.5 Turbo', 'no mode', 11, 0], ['Muse Wonder', 'minimal', 11, 0], ['Llama 3.3 70B', 'no mode', 8.5, 0],
		['DeepSeek V3', 'no mode', 8, 0], ['Claude Haiku 5.5', 'off', 7, 0], ['DeepSeek V4.1 Flash', 'off', 6, 0],
		['Claude Sonnet 5.5', 'low', 4.5, 0],
	];

	function movesChart(root) {
		const W = 760, left = 250, w = 430, max = 40, y0 = 10, rh = 23;
		const x = (v) => left + v / max * w;
		const bottom = y0 + MOVES.length * rh;
		const svg = el('svg', { viewBox: `0 0 ${W} ${bottom + 30}`, role: 'img', 'aria-label': 'Median moves before the first illegal try, per model setting' }, root);
		[0, 10, 20, 30, 40].forEach((t) => {
			el('line', { x1: x(t), x2: x(t), y1: y0, y2: bottom, stroke: GRID }, svg);
			text(svg, x(t), bottom + 18, String(t), { 'text-anchor': 'middle', fill: MUTED });
		});
		MOVES.forEach(([model, setting, v, plus], i) => {
			const y = y0 + i * rh;
			const label = text(svg, left - 10, y + 16, model, { 'text-anchor': 'end', 'font-size': 13 });
			const t = el('tspan', { fill: MUTED }, label);
			t.textContent = ` · ${setting}`;
			const bar = el('rect', { x: left, y: y + 5, width: x(v) - left, height: rh - 9, rx: 2, fill: plus ? TEAL : GREY }, svg);
			el('title', {}, bar).textContent = `${model} (${setting}): median ${v}${plus ? '+' : ''} moves before the first illegal try`;
			text(svg, x(v) + 6, y + 16, `${v}${plus ? '+' : ''}`, { fill: plus ? '#fff' : MUTED, 'font-weight': plus ? 700 : 400, 'font-size': 13 });
		});
	}

	// ---------- Mount ----------

	document.querySelectorAll('[data-chart="ladder"]').forEach(ladderChart);
	document.querySelectorAll('[data-chart="moves"]').forEach(movesChart);

	fetch('games.json')
		.then((r) => r.json())
		.then((games) => {
			document.querySelectorAll('[data-game]').forEach((root) => {
				const game = games[root.dataset.game];
				if (game) mountBoard(root, game);
			});
		})
		.catch(() => {
			document.querySelectorAll('[data-game]').forEach((root) => {
				root.textContent = 'This board could not be loaded.';
			});
		});
})();
