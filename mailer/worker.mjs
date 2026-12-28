// Sends one form email. Cloudflare only delivers to addresses verified in the account, see the README.
export default {
  async fetch(request, env) {
    try {
      const { to, replyTo, subject, text } = await request.json();
      const { messageId } = await env.EMAIL.send({ from: { email: 'website@dhcofkansas.com', name: 'DHC of Kansas website' }, to, replyTo, subject, text });
      return Response.json({ ok: true, id: messageId });
    } catch (e) {
      return Response.json({ ok: false, error: `${e.code || ''} ${e.message}`.trim() }, { status: 502 });
    }
  },
};
