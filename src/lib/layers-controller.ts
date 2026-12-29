/**
 * The Stack's controller, the site's only stateful script: which branch of Layers is open, which
 * Layer the detail area shows, and what that sets on the page. TheStack.astro renders every Layer's
 * button, Slab, bracket and detail, with the attributes lib/layers-markup.ts gives them, and its
 * script hands the root to `startStack`. The script reads the Layers back from their buttons with
 * layers-markup.ts's `layerOf`, and lib/layers-layout.ts says where everything goes. A plain module,
 * so tests drive it with stub elements built from layers-markup.ts's model.
 *
 * The reader's state is the open branch and the picked Layer, which the detail area shows. Picking
 * a Layer opens or folds it as the layout's `select` says. Close and Esc put the picked Layer down,
 * folding it if it is open, so the detail area goes back to the deepest Layer still open, or to
 * nothing; focus, if it was in the Stack, goes to the button of the Layer put down. Esc is the
 * Stack's only while focus is in it, or on nothing.
 *
 * At load the page shows the closed stack where the build placed it, and the script leaves it there:
 * nothing moves until a reader picks a Layer. Slabs and labels then slide to their places over
 * MOVE_MS, which the script gives the CSS as --move-time. The drawing grows at once and shrinks only
 * once the Slabs have slid back up.
 */
import { layersLayout } from './layers-layout.ts';
import { layerOf } from './layers-markup.ts';

/** How long a Slab, a bracket or a label takes to slide to its new place, in milliseconds. */
export const MOVE_MS = 450;

/** Starts the Stack whose root is `root`: the element that holds the drawing and the detail area. */
export function startStack(root: HTMLElement): void {
	const visual = root.querySelector<HTMLElement>('.visual');
	const svg = root.querySelector<SVGSVGElement>('.drawing');
	const labels = root.querySelector<HTMLElement>('.labels');
	const detail = root.querySelector<HTMLElement>('.detail');
	const close = root.querySelector<HTMLButtonElement>('[data-close]');
	const closeName = close?.querySelector<HTMLElement>('[data-name]');
	if (!visual || !svg || !labels || !detail || !close || !closeName) return;

	const byKey = <E extends HTMLElement | SVGElement>(selector: string, key: string) =>
		new Map([...root.querySelectorAll<E>(selector)].map((el) => [el.dataset[key] ?? '', el]));
	const buttons = byKey<HTMLButtonElement>('.layer', 'id');
	const slabs = byKey<SVGGElement>('.slab', 'id');
	const brackets = byKey<SVGPathElement>('.bracket', 'for');
	const details = byKey<HTMLElement>('[data-detail]', 'detail');
	const leaders = new Map(
		[...slabs].map(([id, slab]) => [id, slab.querySelector<SVGPathElement>('.leader')]),
	);
	const layout = layersLayout([...buttons.values()].map(layerOf));
	const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

	/** The open branch, top first. */
	let open: string[] = [];
	/** The picked Layer: the one the detail area shows, in the accent colour. None is ''. */
	let current = '';
	let shrink: ReturnType<typeof setTimeout> | undefined;

	/** Sets everything for the current state, and runs `then` once the drawing has its new height. */
	const render = (then = () => {}) => {
		const placed = layout.place(open);
		for (const [id, button] of buttons) {
			if (button.hasAttribute('aria-expanded')) {
				button.setAttribute('aria-expanded', String(open.includes(id)));
			}
			if (id === current) button.setAttribute('aria-current', 'true');
			else button.removeAttribute('aria-current');
			button.style.setProperty('--y', String(placed.y.get(id)));
			button.toggleAttribute('data-shown', placed.shown.has(id));
		}
		for (const [id, slab] of slabs) {
			slab.style.setProperty('--y', String(placed.slab.get(id)));
			slab.toggleAttribute('data-shown', placed.shown.has(id));
			slab.toggleAttribute('data-current', id === current);
			const d = placed.leader.get(id);
			if (d) leaders.get(id)?.setAttribute('d', d);
		}
		for (const [id, bracket] of brackets) {
			bracket.style.setProperty('--y', String(placed.y.get(id)));
			bracket.style.setProperty('--len', String(placed.span.get(id) ?? 0));
			bracket.toggleAttribute('data-shown', placed.span.has(id));
		}
		for (const [id, about] of details) about.hidden = id !== current;
		// One Close button, beside the shown Layer's title and named after it.
		const shown = details.get(current);
		const head = shown?.querySelector('.head');
		const title = shown?.querySelector('.title')?.textContent;
		close.hidden = !head;
		if (head && close.parentElement !== head) head.append(close);
		closeName.textContent = title ? ` ${title}` : '';

		// Grow the drawing at once; shrink it once the Slabs have slid back up.
		clearTimeout(shrink);
		const resize = () => {
			svg.viewBox.baseVal.height = placed.height;
			then();
		};
		if (reducedMotion.matches || placed.height >= svg.viewBox.baseVal.height) resize();
		else shrink = setTimeout(resize, MOVE_MS);
	};

	/**
	 * Where the detail area sits below the stack, as on a phone, a picked Layer can show off-screen:
	 * bring it all into view. Of one taller than the screen, only the title needs to be.
	 */
	const reveal = () => {
		const title = details.get(current)?.querySelector('.title');
		if (!title) return;
		const box = detail.getBoundingClientRect();
		const tall = box.bottom - box.top > innerHeight;
		const inView = [title.getBoundingClientRect(), ...(tall ? [] : [box])].every(
			({ top, bottom }) => top >= 0 && bottom <= innerHeight,
		);
		if (inView) return;
		detail.scrollIntoView({
			block: tall ? 'start' : 'nearest',
			behavior: reducedMotion.matches ? 'instant' : 'smooth',
		});
	};

	const pick = (id: string) => {
		open = layout.select(open, id);
		current = id;
		render(reveal);
	};

	/**
	 * Close and Esc: put the picked Layer down, folding it if it is open, so the detail area shows
	 * the deepest Layer still open, or nothing. Focus, if it was in the Stack, goes to the button of
	 * the Layer put down. False when no Layer was picked.
	 */
	const putDown = () => {
		const id = current;
		if (!id) return false;
		const inside = root.contains(document.activeElement);
		if (open.includes(id)) open = layout.select(open, id);
		current = open.at(-1) ?? '';
		render();
		if (inside) buttons.get(id)?.focus();
		return true;
	};

	const idAt = (event: Event, selector: string) =>
		(event.target as Element).closest<HTMLElement | SVGElement>(selector)?.dataset.id;

	labels.addEventListener('click', (event) => {
		const id = idAt(event, '.layer');
		if (id) pick(id);
	});
	svg.addEventListener('click', (event) => {
		const id = idAt(event, '.slab[data-shown]');
		if (id) pick(id);
	});
	close.addEventListener('click', putDown);
	addEventListener('keydown', (event) => {
		if (event.key !== 'Escape' || event.defaultPrevented) return;
		// The Stack's while focus is in it, or on nothing: Safari doesn't focus a clicked button.
		const focused = document.activeElement;
		if (focused && focused !== document.body && !root.contains(focused)) return;
		if (putDown()) event.preventDefault();
	});

	// A Slab and its label light up together, under the pointer or with focus.
	const light = (id?: string) => {
		for (const [key, element] of [...buttons, ...slabs]) {
			element.toggleAttribute('data-hot', key === id);
		}
	};
	visual.addEventListener('pointerover', (event) => light(idAt(event, '.layer, .slab')));
	visual.addEventListener('pointerleave', () => light());
	visual.addEventListener('focusin', (event) => light(idAt(event, '.layer')));
	visual.addEventListener('focusout', (event) => {
		if (!visual.contains(event.relatedTarget as Node | null)) light();
	});

	root.style.setProperty('--move-time', `${MOVE_MS}ms`);
	root.toggleAttribute('data-ready', true);
}
