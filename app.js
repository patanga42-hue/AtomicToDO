(function(){
	const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.PUBLIC_CONFIG || {};
	const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

	const els = {
		avatar: null,
		menu: null,
		signOut: null,
		newTitle: null,
		recurrence: null,
		dueDate: null,
		addBtn: null,
		list: null,
		streak: null,
		quip: null,
		tip: null,
		proBtn: null,
		proAsideBtn: null,
		themeToggle: null,
		calendarView: null,
		tabs: null,
	};

	let session = null;
	let profile = null;
	let tasks = [];

	document.addEventListener('DOMContentLoaded', async () => {
		bindEls();
		await ensureSession();
		if (!session) return;
		await loadProfile();
		wireHeader();
		wireComposer();
		wireTabs();
		await loadTasks();
		renderList();
		renderMotivator();
		renderCalendar();
		subscribeRealtime();
	});

	function bindEls(){
		els.avatar = document.getElementById('avatar');
		els.menu = document.getElementById('menu');
		els.signOut = document.getElementById('signOut');
		els.newTitle = document.getElementById('newTitle');
		els.recurrence = document.getElementById('recurrence');
		els.dueDate = document.getElementById('dueDate');
		els.addBtn = document.getElementById('addBtn');
		els.list = document.getElementById('list');
		els.streak = document.getElementById('streak');
		els.quip = document.getElementById('quip');
		els.tip = document.getElementById('tip');
		els.proBtn = document.getElementById('proBtn');
		els.proAsideBtn = document.getElementById('proAsideBtn');
		els.themeToggle = document.getElementById('themeToggle');
		els.calendarView = document.getElementById('calendarView');
		els.tabs = document.querySelectorAll('.tab');
	}

	async function ensureSession(){
		const { data } = await sb.auth.getSession();
		session = data.session;
		if (!session) {
			location.href = '/';
		}
	}

	async function loadProfile(){
		const { data, error } = await sb.from('profiles').select('*').eq('user_id', session.user.id).maybeSingle();
		if (!error && data) profile = data;
		if (!profile) {
			const { data: p } = await sb.from('profiles').insert({ user_id: session.user.id }).select().single();
			profile = p;
		}
		updateAvatar();
	}

	function updateAvatar(){
		const url = session.user.user_metadata.avatar_url || 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="100%" height="100%" rx="12" fill="%231f2937"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Inter" font-size="28" fill="%2394a3b8">🙂</text></svg>';
		els.avatar.src = url;
		els.avatar.addEventListener('click', () => {
			els.menu.hidden = !els.menu.hidden;
		});
	}

	function wireHeader(){
		els.signOut.addEventListener('click', async () => {
			await sb.auth.signOut();
			location.href = '/';
		});
		els.proBtn.addEventListener('click', () => startCheckout());
		els.proAsideBtn.addEventListener('click', () => startCheckout());
		els.themeToggle.addEventListener('click', () => toggleTheme());
	}

	function toggleTheme(){
		const current = document.documentElement.dataset.theme || 'default';
		const next = current === 'default' ? 'neon' : current === 'neon' ? 'sunset' : 'default';
		document.documentElement.dataset.theme = next;
		localStorage.setItem('theme', next);
	}

	function restoreTheme(){
		const t = localStorage.getItem('theme');
		if (t) document.documentElement.dataset.theme = t;
	}

	async function loadTasks(){
		const { data } = await sb.from('tasks').select('*').order('created_at', { ascending: false });
		tasks = data || [];
	}

	function wireComposer(){
		els.addBtn.addEventListener('click', addTask);
		els.newTitle.addEventListener('keydown', (e) => { if (e.key === 'Enter') addTask(); });
	}

	async function addTask(){
		const title = els.newTitle.value.trim();
		if (!title) return;
		const rec = els.recurrence.value;
		const due = els.dueDate.value || null;
		const optimistic = { id: 'tmp_'+Math.random().toString(36).slice(2), title, is_completed: false, recurrence_rule: rec, due_date: due, created_at: new Date().toISOString() };
		tasks.unshift(optimistic);
		renderList();
		els.newTitle.value = '';
		const { data, error } = await sb.from('tasks').insert({ title, recurrence_rule: rec, due_date: due }).select().single();
		if (!error && data) {
			const idx = tasks.findIndex(t => t.id === optimistic.id);
			if (idx > -1) tasks[idx] = data; else tasks.unshift(data);
			renderList();
		}
	}

	function renderList(){
		els.list.innerHTML = '';
		tasks.forEach(task => {
			const li = document.createElement('li');
			const checkbox = document.createElement('div');
			checkbox.className = 'checkbox' + (task.is_completed ? ' done' : '');
			checkbox.innerHTML = task.is_completed ? '✓' : '';
			checkbox.addEventListener('click', () => toggleDone(task));
			const title = document.createElement('div');
			title.className = 'title';
			title.contentEditable = true;
			title.textContent = task.title;
			title.addEventListener('blur', () => updateTitle(task, title.textContent.trim()));
			const meta = document.createElement('div');
			meta.className = 'meta';
			meta.textContent = metaText(task);
			const actions = document.createElement('div');
			actions.className = 'item-actions';
			const del = document.createElement('button');
			del.className = 'icon';
			del.textContent = '🗑';
			del.addEventListener('click', () => removeTask(task));
			actions.appendChild(del);
			li.appendChild(checkbox);
			const col = document.createElement('div');
			col.appendChild(title); col.appendChild(meta);
			li.appendChild(col);
			li.appendChild(actions);
			els.list.appendChild(li);
		});
	}

	function metaText(task){
		const due = task.due_date ? `Due ${task.due_date}` : 'No due date';
		const rec = task.recurrence_rule && task.recurrence_rule !== 'none' ? ` • ${task.recurrence_rule}` : '';
		return due + rec;
	}

	async function updateTitle(task, newTitle){
		if (!newTitle || newTitle === task.title) return;
		const id = task.id;
		Object.assign(task, { title: newTitle });
		renderList();
		await sb.from('tasks').update({ title: newTitle }).eq('id', id);
	}

	async function toggleDone(task){
		const wasDone = task.is_completed;
		task.is_completed = !task.is_completed;
		task.completed_at = task.is_completed ? new Date().toISOString() : null;
		renderList();
		await sb.from('tasks').update({ is_completed: task.is_completed, completed_at: task.completed_at }).eq('id', task.id);
		if (!wasDone && task.is_completed && task.recurrence_rule && task.recurrence_rule !== 'none') {
			await maybeSpawnNext(task);
		}
		renderMotivator();
	}

	async function maybeSpawnNext(task){
		if (!task.due_date) return;
		const next = nextDueDate(task.due_date, task.recurrence_rule);
		if (!next) return;
		await sb.from('tasks').insert({ title: task.title, recurrence_rule: task.recurrence_rule, due_date: next });
	}

	function nextDueDate(yyyy_mm_dd, rule){
		const d = new Date(yyyy_mm_dd + 'T00:00:00');
		switch(rule){
			case 'daily': d.setDate(d.getDate() + 1); break;
			case 'weekly': d.setDate(d.getDate() + 7); break;
			case 'weekdays': {
				const day = d.getDay();
				// if Fri(5) -> add 3; else add 1
				d.setDate(d.getDate() + (day === 5 ? 3 : 1));
				break;
			}
			default: return null;
		}
		return d.toISOString().slice(0,10);
	}

	async function removeTask(task){
		const id = task.id;
		tasks = tasks.filter(t => t.id !== id);
		renderList();
		await sb.from('tasks').delete().eq('id', id);
	}

	function renderMotivator(){
		const recent = summarizeLast7Days(tasks);
		const completedDates = tasks.filter(t => t.completed_at).map(t => new Date(t.completed_at).toISOString().slice(0,10));
		const today = new Date().toISOString().slice(0,10);
		const streak = window.MOTIVATION.computeStreak(completedDates, today);
		els.streak.textContent = `Streak: ${streak}`;
		els.quip.textContent = window.MOTIVATION.pickQuip();
		els.tip.textContent = window.MOTIVATION.habitTip(recent);
	}

	function summarizeLast7Days(all){
		const map = {};
		for (let i=0;i<7;i++){
			const d = new Date(); d.setDate(d.getDate()-i);
			const k = d.toISOString().slice(0,10);
			map[k] = { date: k, completedCount: 0 };
		}
		(all||[]).forEach(t => {
			if (t.completed_at){
				const k = new Date(t.completed_at).toISOString().slice(0,10);
				if (map[k]) map[k].completedCount++;
			}
		});
		return Object.values(map).sort((a,b)=>a.date.localeCompare(b.date));
	}

	function renderCalendar(){
		const el = els.calendarView;
		if (!el) return;
		const now = new Date();
		const first = new Date(now.getFullYear(), now.getMonth(), 1);
		const startDay = (first.getDay() + 6) % 7; // Monday start
		const daysInMonth = new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
		el.innerHTML = '';
		for (let i=0;i<startDay;i++) el.appendChild(document.createElement('div'));
		for (let d=1; d<=daysInMonth; d++){
			const dayEl = document.createElement('div');
			dayEl.className = 'day';
			const dateStr = new Date(now.getFullYear(), now.getMonth(), d).toISOString().slice(0,10);
			const num = document.createElement('div'); num.className = 'num'; num.textContent = d;
			const count = (tasks||[]).filter(t => t.due_date === dateStr).length;
			if (count){ const badge = document.createElement('div'); badge.className = 'badge'; badge.textContent = count; dayEl.appendChild(badge); }
			dayEl.appendChild(num);
			el.appendChild(dayEl);
		}
	}

	function wireTabs(){
		els.tabs.forEach(btn => btn.addEventListener('click', () => {
			els.tabs.forEach(b => b.classList.remove('active'));
			btn.classList.add('active');
			const showCalendar = btn.dataset.tab === 'calendarView';
			els.calendarView.hidden = !showCalendar;
		}));
	}

	function subscribeRealtime(){
		const channel = sb.channel('public:tasks').on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, payload => {
			// Simple sync strategy: refetch all
			loadTasks().then(()=>{ renderList(); renderMotivator(); renderCalendar(); });
		}).subscribe();
	}

	async function startCheckout(){
		const res = await fetch('/api/create-checkout.js', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user_id: session.user.id }) });
		const data = await res.json();
		if (data.url) location.href = data.url;
	}
})();