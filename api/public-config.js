module.exports = async (req, res) => {
	res.setHeader('Cache-Control', 'public, max-age=60');
	res.setHeader('Content-Type', 'application/javascript');
	const cfg = {
		SUPABASE_URL: process.env.SUPABASE_URL || '',
		SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY || ''
	};
	const js = `window.PUBLIC_CONFIG = ${JSON.stringify(cfg)};`;
	res.status(200).send(js);
};