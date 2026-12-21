const router=require('express').Router();
const Joi=require('joi');
const Verification=require('../models/Verification');
const Media=require('../models/Media');
const {protect}=require('../middleware/auth');
router.use(protect);
router.get('/me',async(req,res)=>res.json({success:true,data:await Verification.findOne({owner:req.user._id}).lean()}));
router.post('/me',async(req,res)=>{
    const {error,value}=Joi.object({
        legalName:Joi.string().trim().min(2).max(150).required(),
        registrationNumber:Joi.string().trim().min(2).max(100).required(),
        document:Joi.string().hex().length(24).required()
    }).required().validate(req.body);
    if(error)return res.status(400).json({error:error.details[0].message});
    if(!await Media.exists({_id:value.document,owner:req.user._id,private:true}))return res.status(400).json({error:'Upload your document privately first.'});
    let data=await Verification.findOne({owner:req.user._id});
    if(data&&data.status!=='rejected')return res.status(409).json({error:'Your verification is already pending or approved.'});
    if(data){
        data=await Verification.findOneAndUpdate({_id:data._id,status:'rejected'},{$set:{...value,status:'pending',note:'',createdAt:new Date()},$unset:{reviewedBy:1,reviewedAt:1}},{new:true});
        if(!data)return res.status(409).json({error:'Verification changed. Refresh your profile.'});
    }else{
        try{data=await Verification.create({...value,owner:req.user._id});}
        catch(err){if(err.code!==11000)throw err;return res.status(409).json({error:'Verification already submitted.'});}
    }
    res.status(201).json({success:true,data});
});
module.exports=router;
