const mongoose=require('mongoose');
module.exports=mongoose.model('Verification',new mongoose.Schema({
    owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,unique:true},
    legalName:{type:String,required:true},registrationNumber:{type:String,required:true},
    document:{type:mongoose.Schema.Types.ObjectId,ref:'Media',required:true},
    status:{type:String,enum:['pending','approved','rejected'],default:'pending'},
    note:String,reviewedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User'},
    createdAt:{type:Date,default:Date.now},reviewedAt:Date
}));
