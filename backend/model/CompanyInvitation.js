const mongoose = require('mongoose');

const CompanyInvitationSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'companies', required: true, index: true },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  tokenHash: { type: String, required: true, unique: true },
  role: { type: String, enum: ['company_admin', 'warehouse_manager', 'warehouse_staff', 'staff', 'auditor'], required: true },
  assignedWarehouseIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'warehouses' }],
  invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true },
  reason: { type: String, required: true, trim: true, maxlength: 500 },
  status: { type: String, enum: ['pending', 'accepted', 'revoked', 'expired'], default: 'pending', index: true },
  expiresAt: { type: Date, required: true },
  acceptedAt: { type: Date, default: null },
  revokedAt: { type: Date, default: null },
}, { timestamps: true });

CompanyInvitationSchema.index({ companyId: 1, email: 1, status: 1 });
CompanyInvitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model('company_invitations', CompanyInvitationSchema);
