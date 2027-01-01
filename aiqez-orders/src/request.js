/** Ուղարկում է հայտը /api/request ֆունկցիային։ Վերադարձնում է '' կամ սխալի բանալին։ */
export async function sendRequest(data) {
  try {
    const res = await fetch('/api/request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (res.ok) return '';
    return res.status === 429 ? 'errLimit' : 'errSend';
  } catch {
    return 'errSend';
  }
}
