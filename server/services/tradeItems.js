const side = (trade, name) => trade[name + 'Items']?.length ? trade[name + 'Items'] : [trade[name === 'initiator' ? 'listingInitiator' : 'listingReceiver']];
const all = trade => [...side(trade, 'initiator'), ...side(trade, 'receiver')];
const involving = ids => ({ $or: ['listingInitiator', 'listingReceiver', 'initiatorItems', 'receiverItems'].map(key => ({ [key]: { $in: ids } })) });
module.exports = { side, all, involving };
