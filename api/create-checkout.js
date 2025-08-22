const SITE = process.env.SITE_URL;

module.exports = async (req, res) => {
	if (req.method !== 'POST') {
		res.status(405).json({ error: 'Method not allowed' });
		return;
	}
	try {
		const { user_id } = req.body || {};
		if (!user_id) return res.status(400).json({ error: 'Missing user_id' });
		const secret = process.env.STRIPE_SECRET_KEY;
		const price = process.env.STRIPE_PRICE_ID;
		if (!secret || !price) return res.status(500).json({ error: 'Stripe not configured' });
		const base = SITE || `https://${req.headers.host}`;
		const body = new URLSearchParams();
		body.set('mode', 'subscription');
		body.set('success_url', `${base}/app.html?pro=1`);
		body.set('cancel_url', `${base}/app.html`);
		body.set('line_items[0][price]', price);
		body.set('line_items[0][quantity]', '1');
		body.set('client_reference_id', user_id);
		body.set('metadata[user_id]', user_id);

		const resp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
			method: 'POST',
			headers: {
				'Authorization': `Bearer ${secret}`,
				'Content-Type': 'application/x-www-form-urlencoded'
			},
			body
		});
		const data = await resp.json();
		if (!resp.ok) {
			return res.status(500).json({ error: data.error && data.error.message || 'Stripe error' });
		}
		return res.status(200).json({ url: data.url });
	} catch (e) {
		return res.status(500).json({ error: e.message || 'Unknown error' });
	}
};