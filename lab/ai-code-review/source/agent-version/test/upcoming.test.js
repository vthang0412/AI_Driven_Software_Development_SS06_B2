const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helpers');

// Ngày cách hôm nay n ngày, dạng YYYY-MM-DD.
const inDays = n => new Date(Date.now() + n * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

test('GET /tasks/upcoming: việc chưa xong đến hạn trong 7 ngày, gần hạn nhất trước', async () => {
  const app = await startApp({
    tasks: [
      { id: 1, title: 'Gửi báo cáo', assignee_id: 2, due_date: inDays(5), done: false },
      { id: 2, title: 'Chuẩn bị demo', assignee_id: 2, due_date: inDays(2), done: false },
      { id: 3, title: 'Đã xong', assignee_id: 3, due_date: inDays(1), done: true },
      { id: 4, title: 'Còn xa', assignee_id: 1, due_date: inDays(20), done: false },
    ],
  });
  try {
    const r = await app.call('GET', '/tasks/upcoming');
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.map(t => [t.id, t.daysLeft]), [[2, 2], [1, 5]]);
  } finally {
    await app.close();
  }
});

test('GET /tasks/upcoming?days=... ngoài 1 đến 30 bị từ chối', async () => {
  const app = await startApp();
  try {
    for (const days of ['0', '31', 'abc']) {
      const r = await app.call('GET', `/tasks/upcoming?days=${days}`);
      assert.equal(r.status, 400);
      assert.equal(r.body.error.code, 'INVALID_QUERY');
    }
  } finally {
    await app.close();
  }
});
