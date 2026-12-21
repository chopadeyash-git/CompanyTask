const mongoose=require('mongoose');
module.exports=mongoose.model('Dispute',new mongoose.Schema({
    trade:{type:mongoose.Schema.Types.ObjectId,ref:'Trade',required:true,unique:true},
    author:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
    reason:{type:String,required:true},evidence:[{type:mongoose.Schema.Types.ObjectId,ref:'Media'}],
    status:{type:String,enum:['open','resolved'],default:'open'},resolution:String,
    resolvedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User'},resolvedAt:Date,
    createdAt:{type:Date,default:Date.now}
}));
