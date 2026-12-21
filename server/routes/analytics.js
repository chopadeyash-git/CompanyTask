const router=require('express').Router();
const Trade=require('../models/Trade');
const Listing=require('../models/Listing');
const {side}=require('../services/tradeItems');
const {protect}=require('../middleware/auth');
router.use(protect);
async function rows(user){
    const trades=await Trade.find({$or:[{initiator:user._id},{receiver:user._id}]})
        .populate('initiator receiver','username')
        .populate('listingInitiator listingReceiver initiatorItems receiverItems','title estimatedValue')
        .sort({createdAt:-1}).lean();
    return trades.map(trade=>{
        const incoming=String(trade.receiver?._id)===user.id;
        const give=side(trade,incoming?'receiver':'initiator'),receive=side(trade,incoming?'initiator':'receiver');
        const value=items=>items.reduce((sum,item)=>sum+(item?.estimatedValue||0),0);
        return {id:String(trade._id),createdAt:trade.createdAt,updatedAt:trade.updatedAt,status:trade.status,
            partner:(incoming?trade.initiator:trade.receiver)?.username||'Former member',
            given:give.map(item=>item?.title||'Removed listing').join(' + '),
            received:receive.map(item=>item?.title||'Removed listing').join(' + '),
            givenValue:value(give),receivedValue:value(receive)};
    });
}
router.get('/',async(req,res)=>{
    const [trades,inventory]=await Promise.all([rows(req.user),Listing.find({owner:req.user._id}).select('status estimatedValue').lean()]);
    const completed=trades.filter(t=>t.status==='completed');
    const statuses=trades.reduce((result,t)=>({...result,[t.status]:(result[t.status]||0)+1}),{});
    const stock=inventory.reduce((result,item)=>({...result,[item.status]:(result[item.status]||0)+1}),{});
    const months=completed.reduce((result,t)=>{const key=new Date(t.updatedAt).toISOString().slice(0,7);result[key]=(result[key]||0)+1;return result;},{});
    res.json({success:true,data:{total:trades.length,completed:completed.length,statuses,inventory:stock,months,
        givenValue:completed.reduce((sum,t)=>sum+t.givenValue,0),receivedValue:completed.reduce((sum,t)=>sum+t.receivedValue,0)}});
});
router.get('/export',async(req,res)=>{
    const trades=await rows(req.user);
    function cell(value){
        let text=String(value??'');
        if(/^[\s]*[=+\-@]/.test(text))text="'"+text;
        return '"'+text.replaceAll('"','""')+'"';
    }
    const fields=['id','createdAt','updatedAt','status','partner','given','received','givenValue','receivedValue'];
    const csv=[fields.join(','),...trades.map(row=>fields.map(key=>cell(row[key] instanceof Date?row[key].toISOString():row[key])).join(','))].join('\r\n');
    res.set({'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="trade-history.csv"','Cache-Control':'no-store'}).send(csv);
});
module.exports=router;
