/* Project animations: one timeline per figure, drawn from a time t counted in steps (2.5 = middle of step 3).
   Nothing depends on the clock, so i18n/film.mjs can also save the same animations as videos. */
(() => {
const SECONDS = 5.5;
const lang = document.documentElement.lang;
const LABELS = {fr: ['Lire', 'Pause', 'Étape'], en: ['Play', 'Pause', 'Step'], ar: ['تشغيل', 'إيقاف مؤقت', 'الخطوة']}[lang];
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;

const k = (t, a, b) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a, b, x) => a + (b - a) * x;
const show = (el, v) => { el.style.opacity = v; };
const move = (el, x, y, rest = '') => el.setAttribute('transform', `translate(${x} ${y})${rest}`);
/* position at time t on a list of [time, x, y] */
const path = (t, points) => {
  let i = 0;
  while (i < points.length - 2 && t > points[i + 1][0]) i++;
  const [a, b] = [points[i], points[i + 1]], x = k(t, a[0], b[0]);
  return [mix(a[1], b[1], x), mix(a[2], b[2], x)];
};
const grid = (parent, count, cols, pitch, size) => Array.from({length: count}, (_, i) => {
  const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  for (const [name, value] of Object.entries({x: i % cols * pitch, y: Math.floor(i / cols) * pitch, width: size, height: size, rx: 3})) r.setAttribute(name, value);
  return parent.appendChild(r);
});

const SCENES = {
  agents($) {
    const nodes = [...$.all('.node')], papers = [...$.all('.paper')];
    return (t, option) => {
      if (option === 'no') t = Math.min(t, 2.99);
      move($('.token'), ...path(t, [[0, 20, 54], [.15, 59, 54], [1, 59, 54], [1.15, 157, 54], [2, 157, 54], [2.15, 206, 54], [3, 206, 54], [3.12, 255, 54], [3.45, 255, 54], [3.57, 353, 54]]));
      const at = t < 1 ? 0 : t < 2 ? 1 : t < 3 ? -1 : t < 3.5 ? 2 : 3;
      nodes.forEach((n, i) => n.classList.toggle('on', i === at));
      $('.door').classList.toggle('stop', t >= 2.1 && t < 3);
      $('.door').classList.toggle('open', t >= 3);
      papers.forEach((p, i) => show(p, k(t, [.2, 1.2, 2.15, 3.6][i], [.3, 1.3, 2.25, 3.7][i]) * (1 - (i < 3 ? k(t, [1.1, 2.1, 3.1][i], [1.2, 2.15, 3.2][i]) : 0))));
    };
  },

  kafka($) {
    const m = [...$.all('.msg')], up = 102, low = 222;
    const trip = (el, t, start, y, stay) => {
      move(el, ...path(t, [[start, 67, 60], [start + .12, 67, 156], [start + .25, 67, 156], [start + .37, 200, 156], [start + .5, 200, 156], [start + .62, y === null ? 200 : 334, y ?? 156]]));
      show(el, k(t, start, start + .05) * (y === null ? 1 - k(t, start + .6, start + .7) : 1) * (1 - k(t, stay - .04, stay)));
    };
    return t => {
      trip(m[0], t, .05, up, 1);
      trip(m[1], t, 1.02, up, 2);
      trip(m[2], t, 1.16, null, 2);
      trip(m[3], t, 2.05, low, 3);
      trip(m[4], t, 2.3, up, 3);
      show($('.dup'), k(t, 1.6, 1.66) * (1 - k(t, 1.97, 2)));
      [...$.all('.check')].forEach((c, i) => show(c, k(t, 3.1 + i * .15, 3.2 + i * .15)));
      show($('.lane'), 1 - k(t, 3, 3.1));
    };
  },

  /* same rules as HealthComponent.cpp */
  health($) {
    const story = [[.1, 'ApplyDamage', 30], [1.1, 'ApplyDamage', -10], [2.1, 'ApplyDamage', 30], [2.55, 'Heal', 1000], [3.1, 'ApplyDamage', 100], [3.55, 'Heal', 50]];
    const apply = (hp, call, n) => n <= 0 || hp === 0 ? hp : Math.max(0, Math.min(100, hp + (call === 'Heal' ? n : -n)));
    let hp = 100, last = null;
    const draw = (from, to, x, call, n) => {
      const now = mix(from, to, x);
      $('.life').setAttribute('width', now * 3.2);
      $('.life').classList.toggle('low', now < 45);
      $('.hp').textContent = Math.round(now);
      $('.call').textContent = call ? `Health->${call}(${n}.f)` : 'MaxHealth = 100.f';
      const dead = now < .5;
      move($('.actor'), 200, 136, ` rotate(${dead ? 84 : 0})`);
      $('.actor').classList.toggle('dead', dead);
      show($('.death'), dead && from > 0 ? 1 : 0);
      show($('.ignored'), call && from === to ? 1 : 0);
    };
    const scene = (t, option) => {
      if (option && last) return draw(last[0], last[1], k(t % 1, 0, .12), last[2], last[3]);
      hp = 100; last = null;
      let from = 100, to = 100, shown = null;
      for (const [at, call, n] of story) if (t >= at) { from = to; to = apply(from, call, n); shown = [at, call, n]; }
      draw(from, to, shown ? k(t, shown[0], shown[0] + .12) : 1, shown?.[1], shown?.[2]);
    };
    scene.act = option => {
      const [call, n] = option.split(' ');
      if (call === 'Reset') { last = null; hp = 100; return false; }
      const to = apply(hp, call, +n);
      last = [hp, to, call, n]; hp = to;
      return true;
    };
    return scene;
  },

  gate($) {
    const rows = [...$.all('.req')];
    return t => {
      rows.forEach((r, i) => {
        show(r, mix(.25, 1, k(t, .1 + i * .1, .2 + i * .1)));
        [...r.querySelectorAll('.dot')].forEach((d, j) => show(d, k(t, 1 + i * .06 + j * .02, 1.1 + i * .06 + j * .02) * (d.classList.contains('kafka') ? k(t, 3.05, 3.2) : 1)));
        show(r.querySelector('.mark'), k(t, 1.6, 1.7) * (r.querySelector('.late') ? 1 - k(t, 3.2, 3.25) : 1));
        const late = r.querySelector('.late');
        if (late) show(late, k(t, 3.25, 3.35));
      });
      show($('.nogo'), k(t, 2.1, 2.2) * (1 - k(t, 3.2, 3.3)));
      show($('.risks'), k(t, 3.4, 3.5));
      show($('.alarm'), k(t, 2, 2.1) * (1 - k(t, 3.1, 3.2)));
    };
  },

  /* tests mapped by tia.py on Qistas, commit 7d16025 */
  tests($) {
    const HIT = {
      normalize: [0,1,15,16,17,19,20,21,27,28,29,30,31,32,33,34,65,71,78,79,80,81,82,83,96,97,98,103,106],
      find_pii: [20,21,27,28,29,30,31,32,33,34,73,74,75,76,77,81,82,106],
      make_judge: [20,21,27,28,29,30,31,32,33,34,54,106],
      'Target.ask': 'all',
    };
    const dots = grid($('.dots'), 118, 20, 18, 14);
    return (t, option) => {
      const bugs = t >= 3, name = option || (t >= 2 ? 'Target.ask' : 'normalize');
      const hit = HIT[name], on = i => hit === 'all' || hit.includes(i), lit = t >= 1 && !bugs;
      const count = hit === 'all' ? 118 : hit.length;
      const start = Math.floor(t) + .1;
      dots.forEach((d, i) => {
        if (bugs) {
          d.setAttribute('class', i < 40 && k(t, 3.1 + i * .008, 3.12 + i * .008) ? 'good' : '');
          show(d, i < 60 ? 1 : 0);
        } else {
          d.setAttribute('class', lit && on(i) && t > start + i * .003 ? 'on' : '');
          show(d, t < 1 ? mix(.2, 1, k(t, i * .005, i * .005 + .05)) : 1);
        }
      });
      $('.fn').textContent = bugs ? 'evaluate.py --limit 60' : lit ? `def ${name}(...)` : 'tia.py record';
      $('.sum').textContent = bugs ? `${Math.round(40 * k(t, 3.1, 3.42))} / 60` : lit ? `${Math.round(count * k(t, start, start + .35))} / 118` : `${Math.round(118 * k(t, 0, .6))}`;
      show($('.picked'), lit ? 1 : 0); show($('.mapped'), t < 1 ? 1 : 0); show($('.found'), bugs ? 1 : 0);
    };
  },

  /* rows of planted_errors.csv; answers of `checks.py verify` */
  clinical($) {
    const bad = [4, 9, 15, 22, 31, 40, 52, 63, 77, 90, 122].map(row => row - 2);
    const dots = grid($('.dots'), 121, 22, 17, 13);
    const blocks = [...$.all('.block')], links = [...$.all('.link')];
    return (t, option) => {
      const scan = k(t, .05, .7) * 121;
      show($('.sheet'), 1 - k(t, 2, 2.1)); show($('.chainlog'), k(t, 2.05, 2.15));
      dots.forEach((d, i) => d.setAttribute('class', i >= scan ? '' : bad.includes(i) ? 'bad' : 'seen'));
      $('.sum').textContent = bad.filter(i => i < scan).length;
      [...$.all('.query')].forEach((q, i) => show(q, k(t, 1.05 + i * .15, 1.15 + i * .15)));
      const hit = t >= 3 ? k(t, 3.1, 3.25) : 0, what = option || 'edit';
      blocks.forEach((b, i) => {
        const gone = (what === 'del' && i === 1) || (what === 'last' && i === 2);
        show(b, k(t, 2.1 + i * .15, 2.2 + i * .15) * (gone ? 1 - hit : 1));
        b.classList.toggle('bad', what === 'edit' && i === 1 && hit > .5);
      });
      links.forEach((l, i) => {
        show(l, k(t, 2.2 + i * .15, 2.3 + i * .15) * (what === 'last' && i === 1 ? 1 - hit : 1));
        l.classList.toggle('bad', what !== 'last' && hit > .5 && (what === 'del' || i === 1));
      });
      show($('.edited'), what === 'edit' ? hit : 0);
      show($('.broken'), what !== 'last' ? k(t, 3.4, 3.5) : 0);
      show($('.intact'), t < 3 ? k(t, 2.6, 2.7) : what === 'last' ? k(t, 3.4, 3.5) : 0);
    };
  },

  pipeline($) {
    const boxes = [...$.all('.node')];
    return (t, option) => {
      const heavy = option === 'heavy';
      move($('.barrel'), ...(heavy
        ? path(t, [[1, 66, 168], [1.2, 200, 168], [1.5, 200, 168], [1.65, 200, 218]])
        : path(t, [[.3, 66, 168], [1, 66, 168], [1.2, 200, 168], [2, 200, 168], [2.2, 66, 168], [2.6, 66, 168], [2.8, 200, 168], [3, 200, 168], [3.2, 334, 168]])));
      show($('.barrel'), heavy ? 1 - .6 * k(t, 1.6, 1.7) : k(t, .3, .45));
      const named = !heavy && t >= 2.25;
      $('.name').textContent = heavy ? 'SM_OilBarrel' : named ? 'SM_OilBarrel' : 'oil barrel';
      $('.name').classList.toggle('good', named);
      const refused = !heavy && t >= 1.3 && t < 2.1, passed = !heavy && t >= 2.82 && t < 3.02;
      show($('.refused'), refused ? 1 : 0); show($('.passed'), passed ? 1 : 0);
      show($('.heavy'), heavy ? k(t, 1.4, 1.5) : 0);
      show($('.loop'), heavy ? 0 : k(t, 2, 2.1) * (1 - k(t, 2.9, 3)));
      show($('.done'), k(t, 3.3, 3.45) * (heavy ? 0 : 1));
      const at = heavy ? 1 : t < 1 ? 0 : t < 2 ? 1 : t < 2.7 ? 0 : t < 3 ? 1 : 2;
      boxes.forEach((b, i) => b.classList.toggle('on', i === at));
    };
  },
};

const players = [];
const make = (tag, props, parent) => parent.appendChild(Object.assign(document.createElement(tag), props));

document.querySelectorAll('[data-anim]').forEach(figure => {
  const svg = figure.querySelector('svg');
  const $ = s => svg.querySelector(s);
  $.all = s => svg.querySelectorAll(s);
  const draw = SCENES[figure.dataset.anim]($);
  const captions = [...figure.querySelectorAll('.cap li')], steps = captions.filter(c => !c.dataset.for);
  const tries = [...figure.querySelectorAll('.try button')];
  let t = 0, stop = steps.length, option = null, playing = false, before = 0;

  const bar = figure.querySelector('.ctl');
  const play = make('button', {type: 'button', className: 'play'}, bar);
  const marks = steps.map((_, i) => {
    const b = make('button', {type: 'button', className: 'step', ariaLabel: `${LABELS[2]} ${i + 1}`, onclick: () => start(i)}, bar);
    return [b, make('i', {}, b)];
  });

  const paint = () => {
    const i = Math.min(steps.length - 1, Math.floor(t + 1e-6), option ? Math.ceil(stop) - 1 : 99);
    draw(Math.min(t, (option ? stop : steps.length) - 1e-4), option);
    const own = option && captions.find(c => c.dataset.for === option);
    captions.forEach(c => c.classList.toggle('on', c === (own || steps[i])));
    marks.forEach(([b, fill], j) => {
      fill.style.transform = `scaleX(${Math.max(0, Math.min(1, t - j))})`;
      b.toggleAttribute('aria-current', j === i);
    });
    tries.forEach(b => b.setAttribute('aria-pressed', option === b.dataset.option));
  };
  const label = () => { play.textContent = playing ? '❚❚' : '▶'; play.ariaLabel = LABELS[playing ? 1 : 0]; };
  const tick = now => {
    if (!playing) return;
    t = Math.min(stop, t + Math.min(1000, now - before) / 1000 / SECONDS);
    before = now;
    if (t >= stop) pause();
    paint();
    if (playing) requestAnimationFrame(tick);
  };
  const pause = () => { playing = false; label(); };
  const run = () => {
    players.forEach(p => p.figure !== figure && p.pause());
    if (!playing) { playing = true; before = performance.now(); requestAnimationFrame(tick); }
    label();
  };
  const start = (from, chosen = null, to = steps.length) => {
    t = from; option = chosen; stop = to;
    if (reduce) { t = chosen ? to : from + .95; pause(); paint(); } else { run(); paint(); }
  };
  play.onclick = () => {
    if (playing) return pause();
    if (t >= stop || option) return start(0);
    reduce ? start(Math.min(steps.length - 1, Math.floor(t) + 1)) : run();
  };
  tries.forEach(b => b.onclick = () => {
    const from = +b.dataset.step;
    if (draw.act && !draw.act(b.dataset.option)) return start(0);
    start(from, b.dataset.option, from + 1);
  });

  /* plays once when it comes into view, waits when it leaves; never interrupts a choice made by the visitor */
  let seen = false, waiting = false;
  new IntersectionObserver(([e]) => {
    if (reduce || figure.classList.contains('film')) return;
    if (!e.isIntersecting) { waiting = playing; pause(); }
    else if (!players.some(p => p.chosen()) && (!seen || waiting)) { seen = true; waiting = false; run(); }
  }, {threshold: .6}).observe(svg);

  figure.classList.add('live');
  if (reduce) t = steps.length;
  label(); paint();
  players.push({figure, pause, busy: () => playing, chosen: () => playing && option !== null, steps: steps.length, seek: to => { pause(); option = null; t = to; paint(); }});
});
window.animations = players;
})();
