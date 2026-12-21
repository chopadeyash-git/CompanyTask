const router = require('express').Router();
const Joi = require('joi');
const User = require('../models/User');
const Listing = require('../models/Listing');
const Verification = require('../models/Verification');
const Dispute = require('../models/Dispute');
const Report = require('../models/Report');
const { protect } = require('../middleware/auth');
router.use(protect);
router.use((req, res, next) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Administrator access required.' });
    next();
});
router.get('/:collection', async (req, res) => {
    const models = { users: User, listings: Listing, reports: Report, disputes: Dispute, verifications: Verification };
    const model = models[req.params.collection];
    if (!model) return res.status(404).json({ error: 'Unknown collection.' });
    const { error, value } = Joi.object({
        page: Joi.number().integer().min(1).max(100000).default(1)
    }).validate(req.query);
    if (error) return res.status(400).json({ error: 'Invalid page.' });
    const query = model.find().sort({ _id: -1 }).skip((value.page-1)*20).limit(20);
    if (model === Verification) query.populate('owner','username');
    if (model === Dispute) query.populate('author','username');
    if (model === User) query.select('username email role suspended');
    if (model === Listing) query.populate('owner', 'username');
    if (model === Report) query.populate('listing', 'title hidden').populate('reporter', 'username');
    const [data,total] = await Promise.all([query.lean(), model.countDocuments()]);
    res.json({ success: true, data, total, pages: Math.ceil(total/20) });
});
router.put('/:collection/:id', async (req, res) => {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ error: 'Invalid ID.' });
    const rules = {
        verifications: Joi.object({ status:Joi.string().valid('approved','rejected').required(), note:Joi.string().trim().min(5).max(1000).required() }).required(),
        disputes: Joi.object({ resolution: Joi.string().trim().min(10).max(2000).required() }).required(),
        users: Joi.object({ suspended: Joi.boolean().strict().required() }).required(),
        listings: Joi.object({ hidden: Joi.boolean().strict().required() }).required(),
        reports: Joi.object({ resolved: Joi.boolean().strict().valid(true).required() }).required()
    };
    const schema = rules[req.params.collection];
    if (!schema) return res.status(404).json({ error: 'Unknown collection.' });
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });
    let data;
    if (req.params.collection === 'verifications') {
        data = await Verification.findOneAndUpdate({_id:req.params.id,status:'pending'},{...value,reviewedBy:req.user._id,reviewedAt:new Date()},{new:true});
    } else if (req.params.collection === 'disputes') {
        data = await Dispute.findOneAndUpdate({_id:req.params.id,status:'open'}, {...value,status:'resolved',resolvedBy:req.user._id,resolvedAt:new Date()},{new:true});
        if(data){
            const trade=await require('../models/Trade').findById(data.trade);
            if(trade)await Promise.all([trade.initiator,trade.receiver].map(user=>require('../models/Notification').send(user,trade._id,'An administrator resolved your dispute.')));
        }
    } else if (req.params.collection === 'users') {
        data = await User.findOneAndUpdate({ _id: req.params.id, role: 'user' }, value, { new: true }).select('username suspended');
    } else if (req.params.collection === 'listings') {
        data = await Listing.findByIdAndUpdate(req.params.id, value, { new: true });
    } else {
        data = await Report.findByIdAndUpdate(req.params.id, { ...value, resolvedBy: req.user._id, resolvedAt: new Date() }, { new: true });
    }
    if (!data) return res.status(404).json({ error: 'Record not found or action not permitted.' });
    res.json({ success: true, data });
});
module.exports = router;
