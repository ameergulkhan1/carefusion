const User = require('../models/User');
const Patient = require('../models/Patient.model');
const Doctor = require('../models/Doctor');
const Lab = require('../models/Lab');
const Pharmacy = require('../models/Pharmacy');
const crypto = require('crypto');
const { generateToken, generateRefreshToken, verifyRefreshToken } = require('../config/jwt');
const { sendEmail } = require('../config/email');
const { verifyFirebaseIdToken } = require('../config/firebaseAdmin');

const validRoles = ['patient', 'doctor', 'lab', 'laboratory', 'pharmacy'];

const createRoleProfile = async ({ role, userId, fullName }) => {
  if (role === 'patient') return Patient.create({ user: userId, gender: 'other' });
  if (role === 'doctor') return Doctor.create({ user: userId, specialization: 'General', qualifications: [], consultationFee: 0, availability: [], isVerified: false });
  if (role === 'lab') return Lab.create({ user: userId, userId, labName: fullName, testCatalog: [], isVerified: false });
  if (role === 'pharmacy') return Pharmacy.create({ user: userId, pharmacyName: fullName, inventory: [], isVerified: false });
  return null;
};

exports.register = async (req, res) => {
  try {
    const { fullName, email, password, phone, dateOfBirth, role, acceptTerms, labName, licenseNumber, address, location, homeCollectionAvailable, homeSampleCollectionCharge } = req.body;

    if (!acceptTerms) return res.status(400).json({ success: false, message: 'You must accept the terms and conditions' });

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) return res.status(400).json({ success: false, message: 'Email already registered' });

    const normalizedRole = role === 'laboratory' ? 'lab' : role;
    if (!validRoles.includes(role)) return res.status(400).json({ success: false, message: 'Invalid role specified' });

    const user = await User.create({
      email: email.toLowerCase(),
      password,
      role: normalizedRole,
      fullName,
      phone: phone || null,
      isVerified: false,
      isActive: true
    });

    let roleProfile = null;
    if (normalizedRole === 'patient') {
      roleProfile = await Patient.create({ user: user._id, dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined, gender: 'other' });
    } else if (normalizedRole === 'doctor') {
      roleProfile = await Doctor.create({ user: user._id, specialization: 'General', qualifications: [], consultationFee: 0, availability: [], isVerified: false });
    } else if (normalizedRole === 'lab') {
      let locationObj = { type: 'Point', coordinates: [0, 0] };
      if (location && location.lat && location.lng) locationObj = { type: 'Point', coordinates: [location.lng, location.lat] };
      roleProfile = await Lab.create({ user: user._id, userId: user._id, labName: labName || fullName, licenseNumber: licenseNumber || undefined, address: address || {}, location: locationObj, testCatalog: [], isVerified: false, homeSampleCollection: { available: Boolean(homeCollectionAvailable), additionalCharge: homeSampleCollectionCharge || 0 } });
    } else if (normalizedRole === 'pharmacy') {
      roleProfile = await Pharmacy.create({ user: user._id, pharmacyName: fullName, inventory: [], isVerified: false, ...(licenseNumber && { licenseNumber }) });
    }

    const accessToken = generateToken(user._id, user.role);
    const refreshToken = generateRefreshToken(user._id);
    user.refreshToken = refreshToken;
    await user.save();

    try {
      const emailTemplate = ['doctor', 'lab', 'pharmacy'].includes(normalizedRole) ? 'signup_pending' : 'welcome';
      await sendEmail(user.email, emailTemplate, { name: user.fullName, role: normalizedRole });
    } catch (emailError) {
      console.error('Welcome email failed:', emailError);
    }

    res.status(201).json({
      success: true,
      message: ['doctor', 'lab', 'pharmacy'].includes(normalizedRole) 
        ? 'Registration submitted for approval. Please upload your documents.' 
        : 'Account created successfully',
      data: {
        user: { id: user._id, email: user.email, fullName: user.fullName, role: user.role, status: user.status, phone: user.phone, isVerified: user.isVerified, profilePicture: user.profilePicture },
        roleProfile: roleProfile ? { id: roleProfile._id, ...roleProfile.toObject() } : null,
        tokens: { accessToken, refreshToken }
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ success: false, message: 'Registration failed', error: process.env.NODE_ENV === 'development' ? error.message : undefined });
  }
};

exports.submitOnboarding = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { clinicName, clinicAddress, licenseNumber, experienceYears } = req.body;

    const documentUrls = req.files ? req.files.map(file => file.cloudinary?.url || file.path) : [];

    const user = await User.findByIdAndUpdate(
      userId,
      {
        'onboardingDetails.clinicName': clinicName,
        'onboardingDetails.clinicAddress': clinicAddress,
        'onboardingDetails.licenseNumber': licenseNumber,
        'onboardingDetails.experienceYears': experienceYears,
        'onboardingDetails.documentUrls': documentUrls,
        'onboardingDetails.submittedAt': new Date(),
        status: 'pending_approval'
      },
      { new: true }
    );

    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    res.status(200).json({ success: true, message: 'Details submitted successfully. Awaiting Admin approval.', data: user });
  } catch (error) {
    console.error('Onboarding error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password, rememberMe } = req.body;

    if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password are required' });

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) return res.status(401).json({ success: false, message: 'Invalid email or password' });

    if (!user.isActive) return res.status(403).json({ success: false, message: 'Your account has been deactivated.' });

    if (['doctor', 'lab', 'pharmacy'].includes(user.role)) {
      if (user.status === 'pending_approval') {
        return res.status(403).json({ success: false, message: 'Your account is pending Admin verification.', status: 'pending_approval' });
      }
      if (user.status === 'rejected') {
        return res.status(403).json({ success: false, message: `Your account was rejected. Reason: ${user.rejectionReason}`, status: 'rejected' });
      }
    }

    const isPasswordMatch = await user.comparePassword(password);
    if (!isPasswordMatch) return res.status(401).json({ success: false, message: 'Invalid email or password' });

    const accessToken = generateToken(user._id, user.role, rememberMe ? '30d' : undefined);
    const refreshToken = generateRefreshToken(user._id, rememberMe ? '90d' : undefined);

    user.refreshToken = refreshToken;
    user.lastLogin = new Date();
    await user.save();

    let roleProfile = null;
    if (user.role === 'patient') roleProfile = await Patient.findOne({ $or: [{ user: user._id }, { userId: user._id }] });
    else if (user.role === 'doctor') roleProfile = await Doctor.findOne({ $or: [{ user: user._id }, { userId: user._id }] });
    else if (user.role === 'lab') roleProfile = await Lab.findOne({ $or: [{ user: user._id }, { userId: user._id }] });
    else if (user.role === 'pharmacy') roleProfile = await Pharmacy.findOne({ $or: [{ user: user._id }, { userId: user._id }] });

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: { id: user._id, email: user.email, fullName: user.fullName, role: user.role, status: user.status, phone: user.phone, isVerified: user.isVerified, profilePicture: user.profilePicture, lastLogin: user.lastLogin },
        roleProfile: roleProfile ? { id: roleProfile._id, ...roleProfile.toObject() } : null,
        tokens: { accessToken, refreshToken }
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Login failed', error: process.env.NODE_ENV === 'development' ? error.message : undefined });
  }
};

exports.googleFirebaseAuth = async (req, res) => {
  try {
    const { idToken, role } = req.body;
    if (!idToken) return res.status(400).json({ success: false, message: 'Firebase ID token is required' });

    const decodedToken = await verifyFirebaseIdToken(idToken);
    const email = decodedToken.email ? decodedToken.email.toLowerCase() : null;
    if (!email) return res.status(400).json({ success: false, message: 'Google account email is required' });

    const normalizedRole = validRoles.includes(role) ? role : 'patient';
    let user = await User.findOne({ email }).select('+refreshToken');

    if (!user) {
      const fullName = decodedToken.name || email.split('@')[0];
      const generatedPassword = crypto.randomBytes(32).toString('hex');
      user = await User.create({ email, password: generatedPassword, role: normalizedRole, fullName, phone: null, profilePicture: decodedToken.picture || null, isVerified: true, isActive: true });
      await createRoleProfile({ role: user.role, userId: user._id, fullName: user.fullName });
    }

    if (!user.isActive) return res.status(403).json({ success: false, message: 'Account deactivated.' });
    if (['doctor', 'lab', 'pharmacy'].includes(user.role) && user.status === 'pending_approval') {
       return res.status(403).json({ success: false, message: 'Your account is pending Admin verification.', status: 'pending_approval' });
    }

    user.lastLogin = new Date();
    if (!user.isVerified) user.isVerified = true;
    if (!user.profilePicture && decodedToken.picture) user.profilePicture = decodedToken.picture;

    const accessToken = generateToken(user._id, user.role);
    const refreshToken = generateRefreshToken(user._id);
    user.refreshToken = refreshToken;
    await user.save();

    return res.status(200).json({
      success: true, message: 'Google authentication successful',
      data: { user: { id: user._id, email: user.email, fullName: user.fullName, role: user.role, phone: user.phone, isVerified: user.isVerified, profilePicture: user.profilePicture, lastLogin: user.lastLogin }, tokens: { accessToken, refreshToken } }
    });
  } catch (error) {
    console.error('Google Firebase auth error:', error);
    return res.status(401).json({ success: false, message: 'Google authentication failed' });
  }
};

exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ success: false, message: 'Refresh token is required' });

    const decoded = verifyRefreshToken(refreshToken);
    if (!decoded) return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });

    const user = await User.findById(decoded.userId).select('+refreshToken');
    if (!user || user.refreshToken !== refreshToken) return res.status(401).json({ success: false, message: 'Invalid refresh token' });

    const newAccessToken = generateToken(user._id, user.role);
    const newRefreshToken = generateRefreshToken(user._id);

    user.refreshToken = newRefreshToken;
    await user.save();

    res.status(200).json({ success: true, message: 'Token refreshed successfully', data: { tokens: { accessToken: newAccessToken, refreshToken: newRefreshToken } } });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({ success: false, message: 'Token refresh failed' });
  }
};

exports.logout = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (user) {
      user.refreshToken = null;
      await user.save();
    }
    res.status(200).json({ success: true, message: 'Logout successful' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ success: false, message: 'Logout failed' });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    let roleProfile = null;
    if (user.role === 'patient') roleProfile = await Patient.findOne({ userId: user._id });
    else if (user.role === 'doctor') roleProfile = await Doctor.findOne({ userId: user._id });
    else if (user.role === 'lab') roleProfile = await Lab.findOne({ userId: user._id });
    else if (user.role === 'pharmacy') roleProfile = await Pharmacy.findOne({ userId: user._id });

    res.status(200).json({
      success: true,
      data: {
        user: { id: user._id, email: user.email, fullName: user.fullName, role: user.role, phone: user.phone, isVerified: user.isVerified, profilePicture: user.profilePicture, lastLogin: user.lastLogin, createdAt: user.createdAt },
        roleProfile: roleProfile ? roleProfile.toObject() : null
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ success: false, message: 'Failed to get user profile' });
  }
};

exports.verifyEmail = async (req, res) => {
  try {
    res.status(200).json({ success: true, message: 'Email verified successfully' });
  } catch (error) {
    console.error('Email verification error:', error);
    res.status(500).json({ success: false, message: 'Email verification failed' });
  }
};