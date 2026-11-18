const User = require('../models/User');

// @desc    Get all users pending approval (Doctors, Pharmacies, Labs)
// @route   GET /api/admin/pending
// @access  Private (Admin only)
exports.getPendingUsers = async (req, res) => {
  try {
    // Find users whose role is professional AND status is pending
    const users = await User.find({
      role: { $in: ['doctor', 'lab', 'pharmacy'] },
      status: 'pending_approval'
    }).select('-password -refreshToken'); // Exclude sensitive fields

    res.status(200).json({
      success: true,
      count: users.length,
      data: users
    });
  } catch (error) {
    console.error('Admin get pending error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch pending users' });
  }
};

// @desc    Approve a user
// @route   PUT /api/admin/approve/:userId
// @access  Private (Admin only)
exports.approveUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.status !== 'pending_approval') {
      return res.status(400).json({ success: false, message: 'User is not in pending status' });
    }

    // Update status to active
    user.status = 'active';
    user.isVerified = true; // Mark them as verified
    user.approvedBy = req.user.userId; // Log which admin approved them
    user.approvedAt = new Date();
    
    await user.save();

    res.status(200).json({
      success: true,
      message: 'User approved successfully',
      data: user
    });
  } catch (error) {
    console.error('Admin approve error:', error);
    res.status(500).json({ success: false, message: 'Failed to approve user' });
  }
};

// @desc    Reject a user
// @route   PUT /api/admin/reject/:userId
// @access  Private (Admin only)
exports.rejectUser = async (req, res) => {
  try {
    const { reason } = req.body;
    const user = await User.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Update status to rejected
    user.status = 'rejected';
    user.rejectionReason = reason || 'Documents did not meet requirements';
    user.approvedAt = new Date();
    user.approvedBy = req.user.userId;
    
    await user.save();

    res.status(200).json({
      success: true,
      message: 'User rejected',
      data: user
    });
  } catch (error) {
    console.error('Admin reject error:', error);
    res.status(500).json({ success: false, message: 'Failed to reject user' });
  }
};