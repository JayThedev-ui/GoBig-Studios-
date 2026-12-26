module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Invalid form submission." });
    }
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "Invalid form submission." });
  }
  if (typeof body["bot-field"] === "string" && body["bot-field"].trim()) {
    return res.status(400).json({ error: "Invalid form submission." });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!name || name.length > 100 || !subject || subject.length > 200 ||
      !message || message.length > 3500 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ error: "Please check your name, email, subject, and message." });
  }

  const webhook = process.env.DISCORD_WEBHOOK_URL;
  if (!webhook) {
    console.error("Contact form is missing the DISCORD_WEBHOOK_URL environment variable.");
    return res.status(503).json({ error: "Contact form is not configured." });
  }

  let webhookUrl;
  try {
    webhookUrl = new URL(webhook);
  } catch {
    console.error("Contact form has an invalid Discord webhook URL.");
    return res.status(503).json({ error: "Contact form is not configured." });
  }
  if (webhookUrl.protocol !== "https:" ||
      webhookUrl.hostname !== "discord.com" ||
      !webhookUrl.pathname.startsWith("/api/webhooks/")) {
    console.error("Contact form webhook must be a Discord HTTPS webhook URL.");
    return res.status(503).json({ error: "Contact form is not configured." });
  }

  let discordResponse;
  try {
    discordResponse = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        allowed_mentions: { parse: [] },
        embeds: [{
          title: subject,
          description: message,
          color: 16766243,
          timestamp: new Date().toISOString(),
          fields: [
            { name: "Name", value: name },
            { name: "Email", value: email }
          ]
        }]
      })
    });
  } catch {
    console.error("Discord contact webhook request failed.");
    return res.status(502).json({ error: "Unable to deliver the message." });
  }

  if (!discordResponse.ok) {
    console.error(`Discord contact webhook returned HTTP ${discordResponse.status}.`);
    return res.status(502).json({ error: "Unable to deliver the message." });
  }

  return res.status(200).json({ message: "Message sent." });
};
