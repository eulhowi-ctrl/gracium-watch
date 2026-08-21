// chatId를 넘기면 그 사람에게만(개인화), 생략하면 .env의 기본 TELEGRAM_CHAT_ID로 보낸다.
export async function sendTelegramMessage(text: string, chatId?: string | null): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const target = chatId || process.env.TELEGRAM_CHAT_ID;
  if (!token || !target) {
    console.warn("[telegram] TELEGRAM_BOT_TOKEN/chat_id 미설정 — 알림 생략");
    return false;
  }
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: target, text, parse_mode: "HTML" }),
  });
  if (!res.ok) {
    console.error("[telegram] 전송 실패", res.status, await res.text());
    return false;
  }
  return true;
}
