const router = require('express').Router();
const Joi = require('joi');
const Wanted = require('../models/Wanted');
const Listing = require('../models/Listing');
const { protect } = require('../middleware/auth');
router.use(protect);
router.get('/', async (req,res) => {
    const data = await Wanted.find(req.query.mine === 'true' ? { owner:req.user._id } : {status:'open'})
        .populate('owner','username').populate('responses.listing','title status hidden').sort({_id:-1}).lean();
    for (const row of data) if (String(row.owner?._id)!==req.user.id) row.responses=row.responses.filter(r=>String(r.owner)===req.user.id);
    res.json({success:true,data});
});
router.post('/', async(req,res)=>{
    const {error,value}=Joi.object({
        title:Joi.string().trim().max(100).required(),
        description:Joi.string().trim().max(1000).allow(''),
        category:Joi.string().valid('Electronics','Furniture','Clothing','Services','Vehicles','Other').required(),
        location:Joi.string().trim().max(100).allow('')
    }).required().validate(req.body);
    if(error)return res.status(400).json({error:error.details[0].message});
    res.status(201).json({success:true,data:await Wanted.create({...value,owner:req.user._id})});
});
router.param('id',(req,res,next,id)=>{
    if(!/^[a-f0-9]{24}$/i.test(id))return res.status(400).json({error:'Invalid request ID.'});
    next();
});
router.post('/:id/respond',async(req,res)=>{
    if(!/^[a-f0-9]{24}$/i.test(req.body?.listingId || '')) return res.status(400).json({error:'Choose a listing.'});
    const item=await Listing.findOne({_id:req.body.listingId,owner:req.user._id,status:'available',hidden:{$ne:true}});
    if(!item)return res.status(400).json({error:'Choose an available item you own.'});
    const data=await Wanted.findOneAndUpdate({_id:req.params.id,owner:{$ne:req.user._id},status:'open','responses.owner':{$ne:req.user._id}},
        {$push:{responses:{owner:req.user._id,listing:item._id}}},{new:true});
    if(!data)return res.status(409).json({error:'Request closed, already answered, or owned by you.'});
    res.json({success:true});
});
router.put('/:id/close',async(req,res)=>{
    const data=await Wanted.findOneAndUpdate({_id:req.params.id,owner:req.user._id},{status:'closed'},{new:true});
    if(!data)return res.status(404).json({error:'Request not found.'});
    res.json({success:true,data});
});
module.exports=router;
