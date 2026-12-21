import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/app.js';
import { createDb } from '../server/db.js';

let app;
beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-'));
  app = createApp(await createDb(`file:${join(dir, 'test.db')}`), { secret: 'test' });
});

async function signIn(userId) {
  const agent = request.agent(app);
  await agent.post('/api/session').send({ userId }).expect(200);
  return agent;
}

describe('sharing and access control', () => {
  it('enforces owner, viewer, editor and revoked access', async () => {
    const alice = await signIn('alice');
    const bob = await signIn('bob');
    const { body: doc } = await alice.post('/api/documents').send({ title: 'Plan' }).expect(201);
    const url = `/api/documents/${doc.id}`;

    await bob.get(url).expect(404);

    await alice.put(`${url}/shares/bob`).send({ role: 'viewer' }).expect(200);
    const list = await bob.get('/api/documents').expect(200);
    expect(list.body.owned).toHaveLength(0);
    expect(list.body.shared[0]).toMatchObject({ title: 'Plan', ownerName: 'Alice Ahmed', role: 'viewer' });
    await bob.patch(url).send({ content: '<p>x</p>', version: 1 }).expect(403);

    await alice.put(`${url}/shares/bob`).send({ role: 'editor' }).expect(200);
    await bob.patch(url).send({ content: '<p>from bob</p>', version: 1 }).expect(200);
    await bob.put(`${url}/shares/carol`).send({ role: 'viewer' }).expect(403);
    await bob.delete(url).expect(403);

    await alice.delete(`${url}/shares/bob`).expect(200);
    await bob.get(url).expect(404);
  });

  it('rejects unauthenticated requests', async () => {
    await request(app).get('/api/documents').expect(401);
  });
});

describe('saving', () => {
  it('keeps formatting, strips unsafe markup and rejects stale writes', async () => {
    const alice = await signIn('alice');
    const { body: doc } = await alice.post('/api/documents').send({}).expect(201);
    const content = '<h1>T</h1><p><strong>b</strong> <em>i</em> <u>u</u></p><ul><li><p>one</p></li></ul>';
    await alice.patch(`/api/documents/${doc.id}`)
      .send({ content: `${content}<script>alert(1)</script><img src=x onerror=alert(1)>`, version: 1 })
      .expect(200);
    const saved = await alice.get(`/api/documents/${doc.id}`).expect(200);
    expect(saved.body.content).toBe(content);
    await alice.patch(`/api/documents/${doc.id}`).send({ title: 'Late', version: 1 }).expect(409);
    await alice.patch(`/api/documents/${doc.id}`).send({ title: '  ', version: 2 }).expect(400);
  });
});

describe('import', () => {
  it('turns markdown into a formatted document and refuses other types', async () => {
    const alice = await signIn('alice');
    const res = await alice.post('/api/documents/import')
      .attach('file', Buffer.from('# Title\n\n- **one**\n- two\n'), 'notes.md')
      .expect(201);
    expect(res.body.title).toBe('notes');
    expect(res.body.content).toContain('<h1>Title</h1>');
    expect(res.body.content).toContain('<strong>one</strong>');
    await alice.post('/api/documents/import').attach('file', Buffer.from('x'), 'a.pdf').expect(400);
    await alice.post('/api/documents/import').attach('file', Buffer.alloc(3 * 1024 * 1024, 'a'), 'big.txt').expect(413);
  });
});
