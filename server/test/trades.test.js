const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Listing = require('../models/Listing');

let server, origin, sender, receiver, other;

before(async () => {
    process.env.JWT_SECRET = randomUUID();
    const port = Number(process.env.TEST_MONGO_PORT || 27017);
    await mongoose.connect(`mongodb://127.0.0.1:${port}/barter_test_${randomUUID()}`, {
        serverSelectionTimeoutMS: 3000
    });
    const app = express();
    app.use(express.json());
    app.use('/trades', require('../routes/trades'));
    app.use('/listings', require('../routes/listings'));
    app.use('/auth', require('../routes/auth'));
    app.use('/notifications', require('../routes/notifications'));
    app.use('/wishlist', require('../routes/wishlist'));
    app.use('/businesses', require('../routes/businesses'));
    app.use('/analytics', require('../routes/analytics'));
    app.use('/verification', require('../routes/verification'));
    app.use('/recommendations', require('../routes/recommendations'));
    app.use('/wanted', require('../routes/wanted'));
    app.use('/media', require('../routes/media'));
    app.use('/admin', require('../routes/admin'));
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
    origin = 'http://127.0.0.1:' + server.address().port;
    [sender, receiver, other] = await User.create(['sender', 'receiver', 'other'].map(username => ({
        username, email: username + '@test.com', password: randomUUID()
    })));
});

after(async () => {
    server?.close();
    if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

async function request(user, path, method = 'GET', body) {
    const response = await fetch(origin + path, {
        method,
        headers: { Authorization: 'Bearer ' + user.getSignedJwtToken(), 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    const result = await response.json();
    return { code: response.status, ...result };
}

function item(user) {
    return Listing.create({
        owner: user._id, title: user.username, description: 'Test', category: 'Other', estimatedValue: 80
    });
}

async function propose(user, offered, requested) {
    return request(user, '/trades', 'POST', {
        listingInitiatorId: offered.id, listingReceiverId: requested.id
    });
}

const change = (user, trade, status) => request(user, '/trades/' + trade._id, 'PUT', { status });

test('trade inbox, ownership and dashboard counts survive a session refresh', async () => {
    const offered = await item(sender);
    const requested = await item(receiver);
    assert.equal((await request(sender, '/auth/me')).data.id, sender.id);
    assert.equal((await propose(other, offered, requested)).code, 403);
    assert.equal((await propose(sender, offered, offered)).code, 403);
    const { data: trade } = await propose(sender, offered, requested);
    assert.equal((await request(receiver, '/trades/summary')).data.incoming, 1);
    assert.equal((await request(sender, '/trades/summary')).data.sent, 1);
    assert.equal((await request(receiver, '/trades')).data[0].listingInitiator._id, offered.id);
    assert.deepEqual((await request(other, '/trades')).data, []);
    assert.equal((await change(sender, trade, 'accepted')).code, 403);
    assert.equal((await change(receiver, trade, 'cancelled')).code, 403);
    assert.equal((await change(sender, trade, 'completed')).code, 409);
    assert.equal((await change(receiver, trade, 'rejected')).code, 200);
    assert.equal((await change(receiver, trade, 'accepted')).code, 409);
});

test('completion requires both participants and closes conflicting proposals', async () => {
    const offered = await item(sender);
    const requested = await item(receiver);
    const alternative = await item(other);
    const { data: trade } = await propose(sender, offered, requested);
    const { data: competing } = await propose(other, alternative, requested);
    assert.equal((await change(receiver, trade, 'accepted')).code, 200);
    assert.equal((await change(receiver, competing, 'accepted')).code, 409);
    assert.equal((await propose(other, alternative, requested)).code, 409);
    assert.equal((await request(receiver, '/listings/' + requested.id, 'DELETE')).code, 409);
    assert.equal((await change(other, trade, 'completed')).code, 403);
    const first = await change(sender, trade, 'completed');
    assert.equal(first.data?.status, 'accepted', JSON.stringify(first));
    assert.deepEqual(first.data.confirmedBy, [sender.id]);
    assert.equal((await change(sender, trade, 'completed')).code, 409);
    assert.equal((await change(receiver, trade, 'cancelled')).code, 409);
    assert.equal((await Listing.findById(requested.id)).status, 'pending');
    assert.equal((await change(receiver, trade, 'completed')).data.status, 'completed');
    assert.equal((await change(receiver, trade, 'cancelled')).code, 409);
    assert.equal((await Listing.findById(offered.id)).status, 'traded');
    assert.equal((await Listing.findById(requested.id)).status, 'traded');
    assert.equal((await Listing.findById(alternative.id)).status, 'available');
    assert.equal((await request(other, '/trades')).data.find(t => t._id === competing._id).status, 'cancelled');
});

test('concurrent offers reserve one pair only and cancellation releases it', async () => {
    const requested = await item(receiver);
    const offers = [await item(sender), await item(other)];
    const trades = await Promise.all(offers.map((offer, i) => propose([sender, other][i], offer, requested)));
    const results = await Promise.all(trades.map(t => change(receiver, t.data, 'accepted')));
    assert.deepEqual(results.map(r => r.code).sort(), [200, 409]);
    const winner = results.findIndex(r => r.code === 200);
    assert.equal((await Listing.findById(offers[1 - winner].id)).status, 'available');
    await change(receiver, trades[1 - winner].data, 'rejected');
    assert.equal((await Listing.findById(requested.id)).status, 'pending');
    assert.equal((await change(receiver, trades[winner].data, 'cancelled')).code, 200);
    assert.equal((await Listing.findById(requested.id)).status, 'available');
    assert.equal((await Listing.findById(offers[winner].id)).status, 'available');
});

test('the picker lists only available inventory and reservations cannot be edited away', async () => {
    const offered = await item(sender);
    const requested = await item(receiver);
    const inventory = async () => (await request(sender, '/listings/mine/available')).data.map(t => t._id);
    assert.ok((await inventory()).includes(offered.id));
    assert.ok(!(await inventory()).includes(requested.id));
    const { data: trade } = await propose(sender, offered, requested);
    await change(receiver, trade, 'accepted');
    assert.ok(!(await inventory()).includes(offered.id));
    const path = '/listings/' + offered.id;
    assert.equal((await request(sender, path, 'PUT', { status: 'available' })).code, 400);
    assert.equal((await request(sender, path, 'PUT', { title: 'Renamed' })).code, 409);
    assert.equal((await change(sender, trade, 'cancelled')).code, 200);
    assert.ok((await inventory()).includes(offered.id));
    assert.equal((await request(sender, path, 'PUT', { title: 'Renamed' })).code, 200);
});

test('simultaneous receipt confirmations complete an exchange exactly once', async () => {
    const { data: trade } = await propose(sender, await item(sender), await item(receiver));
    await change(receiver, trade, 'accepted');
    const results = await Promise.all([sender, receiver].map(user => change(user, trade, 'completed')));
    assert.deepEqual(results.map(r => r.data.status).sort(), ['accepted', 'completed']);
    const completed = results.find(r => r.data.status === 'completed').data;
    assert.deepEqual(completed.confirmedBy.sort(), [sender.id, receiver.id].sort());
});

test('private chat streams updates, persists messages and closes when the offer ends', async () => {
    const { data: trade } = await propose(sender, await item(sender), await item(receiver));
    const path = '/trades/' + trade._id + '/messages';
    assert.equal((await fetch(origin + '/trades/events')).status, 401);
    assert.equal((await request(other, path)).code, 404);
    assert.equal((await request(other, path, 'POST', { text: 'private' })).code, 404);
    assert.equal((await request(sender, path, 'POST', { text: ' ' })).code, 400);
    assert.equal((await request(sender, path, 'POST', { text: 'x', sender: receiver.id })).code, 400);
    assert.equal((await request(sender, path, 'POST', { text: 'x'.repeat(1001) })).code, 400);
    const controller = new AbortController();
    const response = await fetch(origin + '/trades/events', {
        headers: { Authorization: 'Bearer ' + receiver.getSignedJwtToken() },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(4000)])
    });
    try {
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        assert.match((await reader.read()).value, /data: refresh/);
        const first = await request(sender, path, 'POST', { text: '  Delivery on Tuesday?  ' });
        assert.equal(first.code, 201);
        assert.equal(first.data.sender, sender.id);
        assert.equal(first.data.text, 'Delivery on Tuesday?');
        assert.equal((await reader.read()).value, 'data: refresh\n\n');
        assert.equal((await request(receiver, path)).data[0]._id, first.data._id);
        await change(receiver, trade, 'accepted');
        const reply = await request(receiver, path, 'POST', { text: 'Yes!' });
        assert.equal(reply.code, 201);
        const inbox = await request(sender, '/trades');
        assert.equal(inbox.data.find(t => t._id === trade._id).lastMessage._id, reply.data._id);
        assert.equal((await request(sender, path + '?before=' + reply.data._id)).data[0]._id, first.data._id);
        await change(sender, trade, 'cancelled');
        assert.equal((await request(sender, path, 'POST', { text: 'Late' })).code, 409);
        assert.equal((await request(sender, path)).data.length, 2);
    } finally {
        controller.abort();
    }
});

test('only verified partners can submit one rating each, and listings show the business average', async () => {
    const offered = await item(sender);
    const requested = await item(receiver);
    const { data: trade } = await propose(sender, offered, requested);
    const path = '/trades/' + trade._id + '/reviews';
    const review = { stars: 5, comment: 'Prompt delivery' };
    assert.equal((await request(sender, path, 'POST', review)).code, 409);
    await change(receiver, trade, 'accepted');
    await change(sender, trade, 'completed');
    assert.equal((await request(receiver, path, 'POST', review)).code, 409);
    await change(receiver, trade, 'completed');
    assert.equal((await request(other, path, 'POST', review)).code, 404);
    for (const body of [{ stars: 0 }, { stars: 6 }, { stars: 2.5 }, { ...review, business: other.id }, { ...review, comment: 'x'.repeat(501) }]) {
        assert.equal((await request(sender, path, 'POST', body)).code, 400);
    }
    const attempts = await Promise.all([1, 2].map(() => request(sender, path, 'POST', review)));
    assert.deepEqual(attempts.map(r => r.code).sort(), [201, 409]);
    assert.equal((await request(receiver, path, 'POST', { stars: 3 })).code, 201);
    const second = (await propose(other, await item(other), await item(receiver))).data;
    await change(receiver, second, 'accepted');
    await change(receiver, second, 'completed');
    await change(other, second, 'completed');
    assert.equal((await request(other, '/trades/' + second._id + '/reviews', 'POST', { stars: 4 })).code, 201);
    const rating = { average: 4.5, count: 2 };
    const active = await item(receiver);
    assert.deepEqual((await request(sender, '/listings/' + active.id)).data.owner.rating, rating);
    const listings = (await request(sender, '/listings?limit=100')).data;
    assert.deepEqual(listings.find(l => l._id === active.id).owner.rating, rating);
    const received = (await request(other, '/trades/reviews/' + receiver.id)).data;
    assert.equal(received.length, 2);
    assert.equal(received[1].author.username, sender.username);
    assert.equal(received[1].author.email, undefined);
    assert.equal(received[1].trade, undefined);
    const inbox = (await request(sender, '/trades')).data.find(t => t._id === trade._id);
    assert.equal(inbox.myReview.stars, 5);
    assert.deepEqual(inbox.receiver.rating, rating);
});

test('inventory and notification access is scoped to the signed-in user', async () => {
    const offered = await item(sender);
    const requested = await item(receiver);
    const { data: trade } = await propose(sender, offered, requested);
    const owned = (await request(sender, '/listings/mine')).data;
    assert.ok(owned.every(listing => listing.owner === sender.id));
    const inbox = await request(receiver, '/notifications');
    const notification = inbox.data.find(row => row.trade === trade._id);
    assert.ok(notification);
    assert.equal(notification.read, false);
    assert.equal((await request(other, '/notifications/' + notification._id + '/read', 'PUT')).code, 404);
    assert.equal((await request(receiver, '/notifications/' + notification._id + '/read', 'PUT')).data.read, true);
    await request(receiver, '/notifications/read', 'PUT');
    assert.equal((await request(receiver, '/notifications')).unread, 0);
});

test('wishlists persist per account and repeated saves are idempotent', async () => {
    const listing = await item(receiver);
    const path = '/wishlist/' + listing.id;
    assert.equal((await request(receiver, path, 'PUT')).code, 400);
    assert.equal((await request(sender, path, 'PUT')).code, 200);
    assert.equal((await request(sender, path, 'PUT')).code, 200);
    assert.equal((await request(sender, '/wishlist')).data.length, 1);
    assert.equal((await request(other, '/wishlist')).data.length, 0);
    await request(other, path, 'DELETE');
    assert.equal((await request(sender, '/wishlist')).data.length, 1);
    await request(sender, path, 'DELETE');
    assert.equal((await request(sender, '/wishlist')).data.length, 0);
});

test('marketplace filters run before pagination and treat search as literal text', async () => {
    await Listing.create([10, 20, 30].map(value => ({
        owner: sender._id, title: 'Filter [test]', description: 'Fixture',
        category: 'Services', condition: 'New', location: 'Pune',
        estimatedValue: value
    })));
    const query = '/listings?search=%5Btest%5D&location=pune&category=Services&condition=New&minValue=15&maxValue=30&sort=valueDesc&limit=1';
    const first = await request(sender, query);
    assert.equal(first.code, 200, JSON.stringify(first));
    assert.equal(first.total, 2);
    assert.equal(first.data[0].estimatedValue, 30);
    const second = await request(sender, query + '&page=2');
    assert.equal(second.data[0].estimatedValue, 20);
    for (const invalid of ['page=-1', 'limit=0', 'minValue=50&maxValue=1', 'sort=invalid']) {
        assert.equal((await request(sender, '/listings?' + invalid)).code, 400);
    }
});

test('business profiles expose public fields and only update the current business', async () => {
    assert.equal((await request(sender, '/businesses/me', 'PUT', { company: 'Acorn', location: 'Pune' })).code, 200);
    const result = await request(receiver, '/businesses/' + sender.id);
    assert.equal(result.data.company, 'Acorn');
    assert.equal(result.data.email, undefined);
    assert.equal(result.data.password, undefined);
    assert.ok(result.listings.every(item => item.owner._id === sender.id && item.status === 'available'));
    assert.equal((await request(sender, '/businesses/me', 'PUT', { role: 'admin' })).code, 400);
    assert.equal((await request(sender, '/businesses/me', 'PUT', { website: 'javascript:alert(1)' })).code, 400);
    assert.equal((await request(other, '/businesses/' + other.id)).data.company, '');
});

test('counteroffers swap the decision to the other business and reserve the new pair', async () => {
    const offered = await item(sender);
    const requested = await item(receiver);
    const replacement = await item(receiver);
    const { data: trade } = await propose(sender, offered, requested);
    const path = '/trades/' + trade._id + '/counteroffer';
    assert.equal((await request(sender, path, 'POST', { listingId: replacement.id })).code, 403);
    assert.equal((await request(other, path, 'POST', { listingId: replacement.id })).code, 403);
    assert.equal((await request(receiver, path, 'POST', { listingId: offered.id })).code, 409);
    const result = await request(receiver, path, 'POST', { listingId: replacement.id, message: 'Try this item' });
    assert.equal(result.code, 200);
    assert.equal(result.data.initiator, receiver.id);
    assert.equal(result.data.receiver, sender.id);
    assert.equal(result.data.counteroffers.length, 1);
    assert.equal((await change(receiver, trade, 'accepted')).code, 403);
    assert.equal((await change(sender, trade, 'accepted')).code, 200);
    assert.equal((await Listing.findById(replacement.id)).status, 'pending');
    assert.equal((await Listing.findById(requested.id)).status, 'available');
    assert.equal((await request(sender, path, 'POST', { listingId: offered.id })).code, 409);
});

test('admin moderation requires admin role, hides listings and blocks suspended accounts', async () => {
    const admin = await User.create({ username: 'moderator', email: 'moderator@test.com', password: randomUUID(), role: 'admin' });
    const listing = await item(receiver);
    assert.equal((await request(sender, '/admin/users')).code, 403);
    assert.equal((await request(sender, '/auth/register', 'POST', { username: 'intruder', email: 'intruder@test.com', password: 'example-password', role: 'admin' })).code, 400);
    assert.equal((await request(sender, '/listings/' + listing.id + '/report', 'POST', { reason: 'Misleading description' })).code, 201);
    const reports = await request(admin, '/admin/reports');
    assert.equal(reports.data[0].reason, 'Misleading description');
    assert.equal((await request(admin, '/admin/listings/' + listing.id, 'PUT', { hidden: true })).code, 200);
    assert.equal((await request(sender, '/listings/' + listing.id)).code, 404);
    assert.equal((await propose(sender, await item(sender), listing)).code, 409);
    await request(admin, '/admin/reports/' + reports.data[0]._id, 'PUT', { resolved: true });
    assert.equal((await request(admin, '/admin/reports')).data[0].resolved, true);
    assert.equal((await request(admin, '/admin/users/' + admin.id, 'PUT', { suspended: true })).code, 404);
    await request(admin, '/admin/users/' + other.id, 'PUT', { suspended: true });
    assert.equal((await request(other, '/trades')).code, 403);
    await request(admin, '/admin/users/' + other.id, 'PUT', { suspended: false });
    assert.equal((await request(other, '/trades')).code, 200);
    await request(admin, '/admin/listings/' + listing.id, 'PUT', { hidden: false });
    assert.equal((await request(sender, '/listings/' + listing.id)).code, 200);
});

test('bundled trades reserve and complete every item, including conflict checks on secondary items', async () => {
    const mine = [await item(sender), await item(sender)];
    const theirs = [await item(receiver), await item(receiver)];
    const result = await request(sender, '/trades', 'POST', { initiatorItems: mine.map(i=>i.id), receiverItems: theirs.map(i=>i.id) });
    assert.equal(result.code, 201);
    const competing = (await propose(other, await item(other), theirs[1])).data;
    await change(receiver, result.data, 'accepted');
    assert.equal((await change(receiver, competing, 'accepted')).code, 409);
    for (const listing of [...mine,...theirs]) assert.equal((await Listing.findById(listing.id)).status, 'pending');
    await change(sender, result.data, 'completed');
    await change(receiver, result.data, 'completed');
    for (const listing of [...mine,...theirs]) assert.equal((await Listing.findById(listing.id)).status, 'traded');
});

test('image upload validates types and protects private documents', async () => {
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
    const publicImage = await request(sender, '/media', 'POST', { data: png });
    assert.equal(publicImage.code, 201);
    assert.equal((await fetch(origin + '/media/' + publicImage.id)).headers.get('content-type'), 'image/png');
    assert.equal((await request(sender, '/media', 'POST', { data: Buffer.from('<svg/>').toString('base64') })).code, 400);
    const secret = await request(sender, '/media', 'POST', { data: png, private: true });
    assert.equal((await fetch(origin + '/media/' + secret.id)).status, 401);
    assert.equal((await fetch(origin + '/media/' + secret.id, { headers: { Authorization:'Bearer '+other.getSignedJwtToken() } })).status, 403);
});

test('wanted requests accept owned inventory and keep other responses private',async()=>{
    const wanted=(await request(sender,'/wanted','POST',{title:'Need desks',category:'Furniture'})).data;
    const listing=await item(receiver);
    assert.equal((await request(other,'/wanted/'+wanted._id+'/respond','POST',{listingId:listing.id})).code,400);
    assert.equal((await request(receiver,'/wanted/'+wanted._id+'/respond','POST',{listingId:listing.id})).code,200);
    assert.equal((await request(sender,'/wanted?mine=true')).data[0].responses.length,1);
    assert.equal((await request(other,'/wanted')).data[0].responses.length,0);
    assert.equal((await request(other,'/wanted/'+wanted._id+'/close','PUT')).code,404);
    await request(sender,'/wanted/'+wanted._id+'/close','PUT');
    assert.equal((await request(other,'/wanted')).data.length,0);
});

test('recommendations exclude own and unavailable stock and explain mutual needs',async()=>{
    await request(sender,'/wanted','POST',{title:'Need other items',category:'Other',location:'Pune'});
    await request(receiver,'/wanted','POST',{title:'Need other items',category:'Other'});
    const listing=await item(receiver);
    const response=await request(sender,'/recommendations');
    const match=response.data.find(row=>row.listing._id===listing.id);
    assert.ok(match);
    assert.ok(match.reasons.some(reason=>reason.includes('also wants')));
    assert.ok(response.data.every(row=>row.listing.owner._id!==sender.id&&row.listing.status==='available'));
});

test('delivery schedules require an accepted trade and confirmation from the other partner',async()=>{
    const trade=(await propose(sender,await item(sender),await item(receiver))).data;
    const path='/trades/'+trade._id+'/schedule';
    const schedule={at:new Date(Date.now()+86400000).toISOString(),method:'pickup',address:'Test warehouse'};
    assert.equal((await request(sender,path,'PUT',schedule)).code,409);
    await change(receiver,trade,'accepted');
    assert.equal((await request(other,path,'PUT',schedule)).code,404);
    const proposed=await request(sender,path,'PUT',schedule);
    assert.equal(proposed.code,200);
    const revision=proposed.data.schedule.revision;
    assert.equal((await request(sender,path+'/confirm','PUT',{revision})).code,409);
    assert.equal((await request(receiver,path+'/confirm','PUT',{revision:'old'})).code,409);
    assert.equal((await request(receiver,path+'/confirm','PUT',{revision})).data.schedule.confirmed,true);
});

test('expired proposals cannot be accepted and leave inventory available',async()=>{
    const offered=await item(sender),requested=await item(receiver);
    const trade=(await propose(sender,offered,requested)).data;
    await require('../models/Trade').findByIdAndUpdate(trade._id,{expiresAt:new Date(Date.now()-1000)});
    assert.equal((await change(receiver,trade,'accepted')).code,409);
    assert.equal((await request(sender,'/trades')).data.find(row=>row._id===trade._id).status,'expired');
    assert.equal((await Listing.findById(offered.id)).status,'available');
    assert.equal((await request(sender,'/trades','POST',{listingInitiatorId:offered.id,listingReceiverId:requested.id,expiresAt:'2000-01-01T00:00:00Z'})).code,400);
});

test('disputes are private to trade participants and administrators resolve them',async()=>{
    const trade=(await propose(sender,await item(sender),await item(receiver))).data;
    await change(receiver,trade,'accepted');
    const path='/trades/'+trade._id+'/dispute';
    assert.equal((await request(other,path)).code,404);
    assert.equal((await request(sender,path,'POST',{reason:'The condition does not match the listing.'})).code,201);
    assert.equal((await request(receiver,path)).data.status,'open');
    assert.equal((await request(receiver,path,'POST',{reason:'A second complaint on the same trade.'})).code,409);
    const admin=await User.findOne({role:'admin'});
    const dispute=(await request(receiver,path)).data;
    assert.equal((await request(sender,'/admin/disputes/'+dispute._id,'PUT',{resolution:'Please arrange return.'})).code,403);
    await request(admin,'/admin/disputes/'+dispute._id,'PUT',{resolution:'Both parties agreed to arrange a return.'});
    assert.equal((await request(receiver,path)).data.status,'resolved');
});

test('verification needs an owned private document and admin review before a badge appears',async()=>{
    const media=await require('../models/Media').create({owner:sender._id,private:true,bytes:Buffer.from('fixture'),type:'image/png'});
    const body={legalName:'Acorn Business',registrationNumber:'ABC-123',document:media.id};
    assert.equal((await request(other,'/verification/me','POST',body)).code,400);
    const submitted=await request(sender,'/verification/me','POST',body);
    assert.equal(submitted.code,201);
    assert.equal((await request(sender,'/businesses/'+sender.id)).data.verified,false);
    const admin=await User.findOne({role:'admin'});
    assert.equal((await request(sender,'/admin/verifications/'+submitted.data._id,'PUT',{status:'approved',note:'Reviewed document'})).code,403);
    await request(admin,'/admin/verifications/'+submitted.data._id,'PUT',{status:'approved',note:'Reviewed registration document'});
    const profile=(await request(other,'/businesses/'+sender.id)).data;
    assert.equal(profile.verified,true);
    assert.equal(profile.registrationNumber,undefined);
    assert.equal(profile.document,undefined);
});

test('analytics and CSV export contain only the current business trades',async()=>{
    const stranger=await User.create({username:'new-business',email:'newbusiness@test.com',password:randomUUID()});
    const summary=await request(sender,'/analytics');
    assert.ok(summary.data.completed>0);
    assert.equal(summary.data.total,(await request(sender,'/trades')).data.length);
    assert.equal((await request(stranger,'/analytics')).data.total,0);
    const csv=await fetch(origin+'/analytics/export',{headers:{Authorization:'Bearer '+stranger.getSignedJwtToken()}});
    assert.match(csv.headers.get('content-type'),/text\/csv/);
    assert.equal((await csv.text()).split('\r\n').length,1);
});
