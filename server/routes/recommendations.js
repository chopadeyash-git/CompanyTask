const router=require('express').Router();
const Wanted=require('../models/Wanted');
const Listing=require('../models/Listing');
const Review=require('../models/Review');
const {protect}=require('../middleware/auth');
router.get('/',protect,async(req,res)=>{
    const needs=await Wanted.find({owner:req.user._id,status:'open'}).lean();
    if(!needs.length)return res.json({success:true,data:[]});
    const [stock,candidates]=await Promise.all([
        Listing.find({owner:req.user._id,status:'available',hidden:{$ne:true}}).lean(),
        Listing.find({owner:{$ne:req.user._id},status:'available',hidden:{$ne:true},category:{$in:needs.map(n=>n.category)}})
            .populate('owner','username').sort({createdAt:-1}).limit(200).lean()
    ]);
    const partnerNeeds=await Wanted.find({owner:{$in:candidates.map(c=>c.owner?._id).filter(Boolean)},status:'open'}).lean();
    await Review.attachRatings(candidates.map(c=>c.owner));
    const ranked=candidates.filter(c=>c.owner).map(listing=>{
        const matching=needs.filter(n=>n.category===listing.category);
        const reasons=['Matches your requested category'];
        let score=1;
        if(matching.some(n=>n.location&&n.location.toLowerCase()===listing.location?.toLowerCase())){
            score+=2;reasons.push('In your requested location');
        }
        if(partnerNeeds.some(n=>String(n.owner)===String(listing.owner._id)&&stock.some(item=>item.category===n.category))){
            score+=3;reasons.push('This business also wants a category you can offer');
        }
        const closest=stock.reduce((best,item)=>!best||Math.abs(item.estimatedValue-listing.estimatedValue)<Math.abs(best.estimatedValue-listing.estimatedValue)?item:best,null);
        if(closest&&Math.abs(closest.estimatedValue-listing.estimatedValue)<=Math.max(1,listing.estimatedValue)*0.2){
            score+=1;reasons.push('You have an item within 20% of this estimated value');
        }
        return {listing,reasons,score};
    }).sort((a,b)=>b.score-a.score).slice(0,20);
    res.json({success:true,data:ranked});
});
module.exports=router;
