const Trade=require('../models/Trade');
const Notification=require('../models/Notification');
let running;
function expireTrades(){
    if(running)return running;
    running=(async()=>{
        const due=await Trade.find({status:'pending',expiresAt:{$lte:new Date()}}).select('_id').limit(500);
        for(const row of due){
            const trade=await Trade.findOneAndUpdate({_id:row._id,status:'pending',expiresAt:{$lte:new Date()}},{status:'expired',updatedAt:new Date()},{new:true});
            if(!trade)continue;
            await Promise.all([trade.initiator,trade.receiver].map(user=>Notification.send(user,trade._id,'Trade proposal expired.')));
            const {notify}=require('../routes/conversations');
            notify(trade.initiator);notify(trade.receiver);
        }
    })().finally(()=>{running=null;});
    return running;
}
module.exports={expireTrades};
