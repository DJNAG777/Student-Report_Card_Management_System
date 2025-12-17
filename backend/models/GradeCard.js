const mongoose = require('mongoose');
const GradeCardSchema = new mongoose.Schema({
  roll: { type: String, index:true },
  name: String,
  discipline: String,
  spi: [Number],
  cpi: [Number],
  semesters: Object,
  pdfPath: String,
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
},{ timestamps: true });

module.exports = mongoose.model('GradeCard', GradeCardSchema);
