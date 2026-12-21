const router=require('express').Router();
const Joi=require('joi');
const Trade=require('../models/Trade');
const Notification=require('../models/Notification');
const {notify}=require('./conversations');
router.param('id',async(req,res,next,id)=>{
    if(!/^[a-f0-9]{24}$/i.test(id))return res.status(400).json({error:'Invalid trade.'});
    const trade=await Trade.findOne({_id:id,$or:[{initiator:req.user._id},{receiver:req.user._id}]});
    if(!trade)return res.status(404).json({error:'Trade not found.'});
    req.trade=trade;next();
});
router.put('/:id/schedule',async(req,res)=>{
    const {error,value}=Joi.object({
        at:Joi.date().iso().greater('now').required(),method:Joi.string().valid('pickup','delivery').required(),
        address:Joi.string().trim().min(5).max(300).required(),
        notes:Joi.string().trim().max(500).allow('')
    }).required().validate(req.body);
    if(error)return res.status(400).json({error:error.details[0].message});
    const data=await Trade.findOneAndUpdate({_id:req.trade._id,status:'accepted'},{
        $set:{schedule:{...value,proposedBy:req.user._id,confirmed:false,revision:new Date().toISOString()}}
    },{new:true});
    if(!data)return res.status(409).json({error:'Only accepted trades can be scheduled.'});
    const partner=req.trade.initiator.equals(req.user._id)?req.trade.receiver:req.trade.initiator;
    await Notification.send(partner,data._id,'Your partner proposed a pickup or delivery schedule.');notify(partner);
    res.json({success:true,data});
});
router.put('/:id/schedule/confirm',async(req,res)=>{
    if(typeof req.body?.revision!=='string')return res.status(400).json({error:'Schedule revision required.'});
    const data=await Trade.findOneAndUpdate({_id:req.trade._id,status:'accepted',
        'schedule.proposedBy':{$exists:true,$ne:req.user._id},'schedule.revision':req.body.revision,
        'schedule.at':{$gt:new Date()},'schedule.confirmed':false},
        {$set:{'schedule.confirmed':true}},{new:true});
    if(!data)return res.status(409).json({error:'Schedule changed or cannot be confirmed.'});
    await Notification.send(data.schedule.proposedBy,data._id,'Your partner confirmed the schedule.');notify(data.schedule.proposedBy);
    res.json({success:true,data});
});
module.exports=router;
