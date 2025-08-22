(function(){
	const QUIPS = [
		"Future you says thanks.",
		"Tiny step, big flex.",
		"You did the hard part: starting.",
		"Momentum loves company.",
		"One checkbox closer to glory.",
		"Okay productivity pancake, flip the next one.",
		"Your streak just winked at you.",
		"Treat yo' task."
	];

	function pickQuip() {
		return QUIPS[Math.floor(Math.random() * QUIPS.length)];
	}

	function computeStreak(completedDatesUtc, todayUtcStr){
		// completedDatesUtc: array of YYYY-MM-DD strings in UTC
		const set = new Set(completedDatesUtc);
		let streak = 0;
		let d = new Date(todayUtcStr + 'T00:00:00Z');
		while (set.has(d.toISOString().slice(0,10))) {
			streak++;
			d.setUTCDate(d.getUTCDate() - 1);
		}
		return streak;
	}

	function habitTip(recent){
		// recent: array of last 7 days like [{date:'YYYY-MM-DD', completedCount:number}]
		const days = recent || [];
		const completed = days.filter(d => d.completedCount > 0).length;
		if (completed >= 5) return "Keep the chain going — you’re on a roll.";
		if (completed === 0) return "Make it obvious: put one tiny task where you’ll see it.";
		if (completed <= 2) return "Shrink it: 2-minute version counts. Start small, finish fast.";
		return "Stack it: attach one task to a routine you already do.";
	}

	window.MOTIVATION = { pickQuip, habitTip, computeStreak };
})();