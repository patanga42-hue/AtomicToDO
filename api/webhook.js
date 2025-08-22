const crypto = require('crypto');

async function readRawBody(req){
	return new Promise((resolve, reject) => {
		let data = [];
		req.on('data', chunk => data.push(chunk));
		req.on('end', () => resolve(Buffer.concat(data)));
		req.on('error', reject);
	});
}

function verifyStripeSignature(rawBody, signatureHeader, secret){
	if (!signatureHeader) return false;
	const items = Object.fromEntries(signatureHeader.split(',').map(p => p.split('=')));
	const t = items.t; const v1 = items.v1;
	if (!t || !v1) return false;
	const payload = `${t}.${rawBody}`;
	const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
	return crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(expected));
}

async function setPro(userId, isPro){
	const url = `${process.env.SUPABASE_URL}/rest/v1/profiles?user_id=eq.${encodeURIComponent(userId)}`;
	const resp = await fetch(url, {
		method: 'PATCH',
		headers: {
			'apikey': process.env.SUPABASE_SERVICE_ROLE_KEY,
			'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
			'Content-Type': 'application/json',
			'Prefer': 'return=minimal'
		},
		body: JSON.stringify({ is_pro: !!isPro })
	});
	if (resp.status === 404) {
		// Create row if missing
		await fetch(`${process.env.SUPABASE_URL}/rest/v1/profiles`, {
			method: 'POST',
			headers: {
				'apikey': process.env.SUPABASE_SERVICE_ROLE_KEY,
				'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
				'Content-Type': 'application/json',
				'Prefer': 'resolution=merge-duplicates'
			},
			body: JSON.stringify({ user_id: userId, is_pro: !!isPro })
		});
	}
}

module.exports = async (req, res) => {
	if (req.method !== 'POST') {
		res.status(405).json({ error: 'Method not allowed' });
		return;
	}
	const secret = process.env.STRIPE_WEBHOOK_SECRET;
	if (!secret) return res.status(500).json({ error: 'Webhook not configured' });
	const raw = await readRawBody(req);
	const sig = req.headers['stripe-signature'];
	if (!verifyStripeSignature(raw, sig, secret)) {
		return res.status(400).json({ error: 'Invalid signature' });
	}
	let event;
	try { event = JSON.parse(raw.toString('utf8')); } catch (e) { return res.status(400).json({ error: 'Invalid JSON' }); }
	try {
		if (event.type === 'checkout.session.completed') {
			const s = event.data.object || {};
			const userId = s.client_reference_id || (s.metadata && s.metadata.user_id);
			if (userId) await setPro(userId, true);
		}
		if (event.type === 'customer.subscription.deleted' || event.type === 'customer.subscription.updated') {
			const sub = event.data.object || {};
			const userId = sub.metadata && sub.metadata.user_id;
			if (userId) await setPro(userId, sub.status === 'active');
		}
		return res.status(200).json({ received: true });
	} catch (e) {
		return res.status(500).json({ error: e.message || 'Webhook handler error' });
	}
};