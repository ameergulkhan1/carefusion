const User = require('../models/User');

const buildSearch = (base, q, fields) => {
  const filter = { ...base };
  if (q && q.trim()) {
    const rx = { $regex: q.trim(), $options: 'i' };
    filter.$or = fields.map((f) => ({ [f]: rx }));
  }
  return filter;
};

exports.searchUsers = (roleFilter, fields) => async (req, res) => {
  try {
    const { q = '', limit = 20 } = req.query;
    const users = await User.find(
      buildSearch({ role: { $in: roleFilter }, status: 'active' }, q, fields)
    )
      .select('fullName email role profilePicture onboardingDetails.clinicName')
      .limit(Math.min(Number(limit) || 20, 50))
      .lean();
    res.status(200).json({ success: true, data: users });
  } catch (err) {
    console.error('directory search error:', err);
    res.status(500).json({ success: false, message: 'Search failed' });
  }
};

exports.searchDoctors  = exports.searchUsers(['doctor'], ['fullName', 'email', 'onboardingDetails.clinicName']);
exports.searchPatients = exports.searchUsers(['patient'], ['fullName', 'email']);
exports.searchPharmacies = exports.searchUsers(['pharmacy'], ['fullName', 'email', 'onboardingDetails.clinicName']);
exports.searchLabs = exports.searchUsers(['lab', 'laboratory'], ['fullName', 'email', 'onboardingDetails.clinicName']);

exports.getUserPublic = async (req, res) => {
  try {
    const u = await User.findById(req.params.id)
      .select('fullName email role profilePicture onboardingDetails.clinicName')
      .lean();
    if (!u) return res.status(404).json({ success: false, message: 'User not found' });
    res.status(200).json({ success: true, data: u });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch user' });
  }
};