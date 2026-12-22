export async function putJson(url: string, data: object) {
    const response = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!response.ok) {
        throw new Error(`Update failed (HTTP ${response.status})`);
    }
}
